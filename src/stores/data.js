// Einziger Datenspeicher. Komponenten schreiben nur über diese Aktionen.
import { defineStore } from 'pinia'
import { reactive, ref, watch } from 'vue'
import { KINDS, emptySave, loadSave, SAVE_VERSION } from '../lib/schema.js'
import { isoToday } from '../lib/dates.js'
import { TEMPLATES } from '../lib/templates.js'

export const STORAGE_KEY = 'kleinprojekte'
const META_KEY = 'kleinprojekte-meta'

const newId = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36))

export const useDataStore = defineStore('data', () => {
  const data = reactive(emptySave())
  const meta = reactive({ lastExport: null })
  const loadError = ref(null)

  function replace(next) {
    for (const k of Object.keys(KINDS)) data[k] = next[k]
  }

  function load(storage = globalThis.localStorage) {
    try {
      const raw = storage?.getItem(STORAGE_KEY)
      if (raw) replace(loadSave(JSON.parse(raw)))
      Object.assign(meta, JSON.parse(storage?.getItem(META_KEY) || '{}'))
    } catch (e) {
      loadError.value = e.message
    }
  }

  function get(kind, id) {
    return data[kind].find((x) => x.id === id)
  }

  function add(kind, fields) {
    const item = KINDS[kind].parse({ id: newId(), ...fields })
    data[kind].push(item)
    return item
  }

  function update(kind, id, patch) {
    const i = data[kind].findIndex((x) => x.id === id)
    if (i < 0) return null
    data[kind][i] = KINDS[kind].parse({ ...data[kind][i], ...patch, id })
    return data[kind][i]
  }

  function remove(kind, id) {
    data[kind] = data[kind].filter((x) => x.id !== id)
    if (kind === 'projects') {
      for (const k of ['tasks', 'appointments', 'notes', 'costs']) data[k] = data[k].filter((x) => x.projectId !== id)
      for (const c of data.contacts) c.projectIds = c.projectIds.filter((p) => p !== id)
    }
  }

  function createProject(fields, templateId = 'leer') {
    const tpl = TEMPLATES.find((t) => t.id === templateId) ?? TEMPLATES[0]
    const p = add('projects', { phases: [...tpl.phases], createdAt: new Date().toISOString(), ...fields })
    for (const [phase, title] of tpl.tasks) add('tasks', { projectId: p.id, title, phase })
    return p
  }

  function toggleTask(id, today = isoToday()) {
    const t = get('tasks', id)
    if (t) update('tasks', id, { done: !t.done, doneAt: t.done ? null : today })
  }

  /** Kontakte übernehmen; Dubletten (gleicher Name + Telefon/E-Mail) werden übersprungen. */
  function importContacts(list, projectId = null) {
    let added = 0
    for (const c of list) {
      const dup = data.contacts.find(
        (x) => x.name === c.name && ((c.phone && x.phone === c.phone) || (c.email && x.email === c.email) || (!c.phone && !c.email)),
      )
      if (dup) {
        if (projectId && !dup.projectIds.includes(projectId)) dup.projectIds.push(projectId)
        continue
      }
      add('contacts', { ...c, projectIds: projectId ? [projectId] : [] })
      added++
    }
    return added
  }

  function exportJson() {
    meta.lastExport = isoToday()
    return JSON.stringify({ app: 'kleinprojekte', exportedAt: new Date().toISOString(), version: SAVE_VERSION, ...toRawData() }, null, 2)
  }

  function toRawData() {
    return Object.fromEntries(Object.keys(KINDS).map((k) => [k, data[k].map((x) => ({ ...x }))]))
  }

  function importJson(text) {
    let raw
    try {
      raw = JSON.parse(text)
    } catch {
      throw new Error('Die Datei ist kein gültiges JSON.')
    }
    replace(loadSave(raw))
  }

  function reset() {
    replace(emptySave())
  }

  return { data, meta, loadError, load, get, add, update, remove, createProject, toggleTask, importContacts, exportJson, importJson, reset }
})

/** Speichert jede Änderung im localStorage. */
export function persistDataStore(store, storage = globalThis.localStorage) {
  store.load(storage)
  watch(
    () => store.data,
    (d) => storage.setItem(STORAGE_KEY, JSON.stringify({ version: SAVE_VERSION, ...d })),
    { deep: true },
  )
  watch(
    () => store.meta,
    (m) => storage.setItem(META_KEY, JSON.stringify(m)),
    { deep: true },
  )
  navigator.storage?.persist?.().catch(() => {})
}
