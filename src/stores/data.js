// Einziger Datenspeicher: Projektliste vom Server und das geöffnete Projekt mit Auscheck-Zustand.
// Lokale Kopie je Projekt im localStorage → Ansehen und (ausgecheckt) Bearbeiten auch offline.
import { defineStore } from 'pinia'
import { computed, reactive, ref } from 'vue'
import { KINDS, SAVE_VERSION, loadProject, newId, splitLegacySave } from '../lib/schema.js'
import { cleanName, nameError, sameName, sanitizeName } from '../lib/names.js'
import { isExpired, formatTime } from '../lib/lock.js'
import { projectFromTemplate } from '../lib/templates.js'
import { isoToday } from '../lib/dates.js'
import { api } from '../lib/api.js'

export const LEGACY_KEY = 'kleinprojekte'
const LIST_KEY = 'kleinprojekte:list'
const PREFIX = 'kleinprojekte:p:'

export const useDataStore = defineStore('data', () => {
  const store = () => globalThis.localStorage
  const read = (key) => {
    try {
      return JSON.parse(store()?.getItem(key) ?? 'null')
    } catch {
      return null
    }
  }
  const write = (key, v) => store()?.setItem(key, JSON.stringify(v))

  const list = ref([]) // [{ name, lockedUntil }]
  const online = ref(true)
  const now = ref(Date.now())
  // base = Änderungszeit der Server-Datei, auf der die lokalen Daten beruhen
  const cur = reactive({ name: null, data: null, base: null, dirty: false, checkedOutAt: null, lockedUntil: null, serverNewer: false })

  const editable = computed(() => cur.checkedOutAt != null)
  const expired = computed(() => editable.value && isExpired(cur.checkedOutAt, now.value))

  function persist() {
    now.value = Date.now()
    if (cur.name) write(PREFIX + cur.name, { data: cur.data, base: cur.base, dirty: cur.dirty, checkedOutAt: cur.checkedOutAt })
  }
  const local = (name) => read(PREFIX + name)

  /** Beim App-Start: abgelaufene Auscheck-Markierungen aufheben (ungespeicherte Änderungen bleiben). */
  function init(t = Date.now()) {
    const s = store()
    if (!s) return
    for (let i = 0; i < s.length; i++) {
      const key = s.key(i)
      if (!key?.startsWith(PREFIX)) continue
      const v = read(key)
      if (v?.checkedOutAt && isExpired(v.checkedOutAt, t)) write(key, { ...v, checkedOutAt: null })
    }
    list.value = read(LIST_KEY) ?? []
  }

  /** Regelmäßig aufgerufen: Uhr für Restzeit; ohne Änderungen endet die Markierung mit der Sperre. */
  function tick(t = Date.now()) {
    now.value = t
    if (expired.value && !cur.dirty) {
      cur.checkedOutAt = null
      persist()
    }
  }

  async function net(fn) {
    try {
      const r = await fn()
      online.value = true
      return r
    } catch (e) {
      if (e.offline) online.value = false
      throw e
    }
  }

  async function loadList() {
    try {
      list.value = (await net(api.list)).sort((a, b) => a.name.localeCompare(b.name, 'de'))
      write(LIST_KEY, list.value)
    } catch (e) {
      if (!e.offline) throw e
    }
  }

  const isDirty = (name) => !!local(name)?.dirty

  function setLock(name, lockedUntil) {
    const item = list.value.find((p) => p.name === name)
    if (item) item.lockedUntil = lockedUntil
    if (cur.name === name) cur.lockedUntil = lockedUntil
    write(LIST_KEY, list.value)
  }

  /** Projekt öffnen: lokale Kopie sofort, dann Server-Stand (außer bei ungespeicherten Änderungen). */
  async function open(name) {
    const l = local(name)
    Object.assign(cur, { name, data: l?.data ?? null, base: l?.base ?? null, dirty: !!l?.dirty, checkedOutAt: l?.checkedOutAt ?? null, lockedUntil: null, serverNewer: false })
    try {
      const r = await net(() => api.get(name))
      if (cur.name !== name) return
      cur.lockedUntil = r.lockedUntil
      setLock(name, r.lockedUntil)
      if (!cur.dirty) Object.assign(cur, { data: loadProject(r.data), base: r.modified })
      else cur.serverNewer = r.modified !== cur.base
      persist()
    } catch (e) {
      if (!e.offline || !cur.data) throw e
    }
  }

  /**
   * Auschecken: Sperre anlegen und aktuellen Stand holen.
   * Sind lokal ungespeicherte Änderungen da und der Server-Stand ist neuer, entscheidet keepLocal(): true = lokale behalten.
   */
  async function checkout(keepLocal = () => true) {
    const name = cur.name
    let r
    try {
      r = await net(() => api.checkout(name))
    } catch (e) {
      if (e.status === 409) {
        setLock(name, e.body.lockedUntil ?? null)
        throw new Error(`Das Projekt ist auf einem anderen Gerät ausgecheckt${e.body.lockedUntil ? ` (bis ${formatTime(e.body.lockedUntil)} Uhr)` : ''}.`)
      }
      throw e
    }
    const g = await net(() => api.get(name))
    if (!cur.dirty || (g.modified !== cur.base && !keepLocal())) Object.assign(cur, { data: loadProject(g.data), dirty: false })
    Object.assign(cur, { base: g.modified, checkedOutAt: Date.now(), serverNewer: false })
    setLock(name, r.lockedUntil)
    persist()
  }

  /** Ist die eigene Sperre abgelaufen, vor dem Speichern neu auschecken. */
  async function ensureLock(keepLocal) {
    if (!editable.value) throw new Error('Das Projekt ist nicht ausgecheckt.')
    if (isExpired(cur.checkedOutAt)) await checkout(keepLocal)
  }

  const payload = () => ({ ...JSON.parse(JSON.stringify(cur.data)), version: SAVE_VERSION })

  async function save(keepLocal) {
    await ensureLock(keepLocal)
    const r = await net(() => api.save(cur.name, payload()))
    Object.assign(cur, { base: r.modified, dirty: false, checkedOutAt: Date.now() })
    setLock(cur.name, r.lockedUntil)
    persist()
  }

  async function checkin(keepLocal) {
    await ensureLock(keepLocal)
    const r = await net(() => api.checkin(cur.name, payload()))
    Object.assign(cur, { base: r.modified, dirty: false, checkedOutAt: null })
    setLock(cur.name, null)
    persist()
  }

  /** Sperre auf dem Server entfernen (egal von welchem Gerät). */
  async function unlock() {
    await net(() => api.unlock(cur.name))
    cur.checkedOutAt = null
    setLock(cur.name, null)
    persist()
  }

  /** Eigene Bearbeitung abbrechen: Sperre lösen, lokale Änderungen verwerfen. */
  async function discard() {
    await unlock()
    const r = await net(() => api.get(cur.name))
    Object.assign(cur, { data: loadProject(r.data), base: r.modified, dirty: false, serverNewer: false })
    persist()
  }

  async function rename(to) {
    to = cleanName(to)
    const err = nameError(to)
    if (err) throw new Error(err)
    if (to === cur.name) return
    if (!editable.value) throw new Error('Zum Umbenennen das Projekt erst auschecken.')
    const from = cur.name
    await net(() => api.rename(from, to))
    store()?.removeItem(PREFIX + from)
    cur.name = to
    persist()
    list.value = list.value.map((p) => (p.name === from ? { ...p, name: to } : p)).sort((a, b) => a.name.localeCompare(b.name, 'de'))
    write(LIST_KEY, list.value)
  }

  /** Neues Projekt auf dem Server anlegen; es ist danach ausgecheckt. */
  async function createProject(name, info = {}, templateId = 'leer') {
    name = cleanName(name)
    const err = nameError(name)
    if (err) throw new Error(err)
    const clash = list.value.find((p) => sameName(p.name, name))
    if (clash) throw new Error(`Ein Projekt „${clash.name}“ gibt es schon.`)
    const data = projectFromTemplate(templateId, info)
    const r = await net(() => api.create(name, data))
    Object.assign(cur, { name, data, base: r.modified, dirty: false, checkedOutAt: Date.now(), lockedUntil: r.lockedUntil, serverNewer: false })
    persist()
    list.value = [...list.value, { name, lockedUntil: r.lockedUntil }].sort((a, b) => a.name.localeCompare(b.name, 'de'))
    write(LIST_KEY, list.value)
    return name
  }

  async function deleteProject() {
    if (!editable.value) throw new Error('Zum Löschen das Projekt erst auschecken.')
    const name = cur.name
    await net(() => api.remove(name))
    store()?.removeItem(PREFIX + name)
    list.value = list.value.filter((p) => p.name !== name)
    write(LIST_KEY, list.value)
    Object.assign(cur, { name: null, data: null, checkedOutAt: null, dirty: false })
  }

  // ---- Inhalt des geöffneten Projekts (nur ausgecheckt) ----
  function change() {
    if (!editable.value) throw new Error('Das Projekt ist nicht ausgecheckt.')
  }
  function changed() {
    cur.dirty = true
    persist()
  }

  const get = (kind, id) => cur.data?.[kind].find((x) => x.id === id)

  function add(kind, fields) {
    change()
    const item = KINDS[kind].parse({ id: newId(), ...fields })
    cur.data[kind].push(item)
    changed()
    return item
  }

  function update(kind, id, patch) {
    change()
    const i = cur.data[kind].findIndex((x) => x.id === id)
    if (i < 0) return null
    cur.data[kind][i] = KINDS[kind].parse({ ...cur.data[kind][i], ...patch, id })
    changed()
    return cur.data[kind][i]
  }

  function remove(kind, id) {
    change()
    cur.data[kind] = cur.data[kind].filter((x) => x.id !== id)
    changed()
  }

  function updateProject(patch) {
    change()
    cur.data = loadProject({ ...cur.data, project: { ...cur.data.project, ...patch } })
    changed()
  }

  function toggleTask(id, today = isoToday()) {
    const t = get('tasks', id)
    if (t) update('tasks', id, { done: !t.done, doneAt: t.done ? null : today })
  }

  /** Kontakte ins Projekt übernehmen; Dubletten (gleicher Name + Telefon/E-Mail) werden übersprungen. */
  function importContacts(items) {
    let added = 0
    for (const c of items) {
      const dup = cur.data.contacts.find(
        (x) => x.name === c.name && ((c.phone && x.phone === c.phone) || (c.email && x.email === c.email) || (!c.phone && !c.email)),
      )
      if (dup) continue
      add('contacts', c)
      added++
    }
    return added
  }

  function exportJson() {
    return JSON.stringify({ app: 'kleinprojekte', exportedAt: new Date().toISOString(), ...payload() }, null, 2)
  }

  /** Projekt-JSON einspielen: ersetzt den lokalen Stand, gespeichert wird erst mit „Speichern“. */
  function importJson(text) {
    change()
    let raw
    try {
      raw = JSON.parse(text)
    } catch {
      throw new Error('Die Datei ist kein gültiges JSON.')
    }
    cur.data = loadProject(raw)
    changed()
  }

  /** Alte Gesamtsicherung (Version 1) als einzelne Projekte auf den Server übertragen. */
  async function importLegacy(text) {
    let raw
    try {
      raw = JSON.parse(text)
    } catch {
      throw new Error('Die Datei ist kein gültiges JSON.')
    }
    const { projects, droppedContacts } = splitLegacySave(raw)
    await loadList()
    const taken = list.value.map((p) => p.name)
    const created = []
    for (const p of projects) {
      let name = sanitizeName(p.name)
      for (let i = 2; taken.some((t) => sameName(t, name)); i++) name = `${sanitizeName(p.name).slice(0, 95)} (${i})`
      await net(() => api.create(name, p.data, false))
      taken.push(name)
      created.push(name)
    }
    await loadList()
    return { created, droppedContacts }
  }

  return {
    list, online, now, cur, editable, expired,
    init, tick, loadList, isDirty, open, checkout, save, checkin, unlock, discard, rename, createProject, deleteProject,
    get, add, update, remove, updateProject, toggleTask, importContacts, exportJson, importJson, importLegacy,
  }
})
