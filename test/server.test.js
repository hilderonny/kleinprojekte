// Server und Store gemeinsam: echte HTTP-Aufrufe gegen ein temporäres Datenverzeichnis.
import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { setActivePinia, createPinia } from 'pinia'
import { createApp } from '../server/app.js'
import { setApiBase } from '../src/lib/api.js'
import { useDataStore } from '../src/stores/data.js'
import { LOCK_MS } from '../src/lib/lock.js'
import { SAVE_VERSION } from '../src/lib/schema.js'

let dir, server, base
const url = (p = '') => `${base}/api/projects${p}`
const req = async (method, p, body) => {
  const r = await fetch(url(p), { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) })
  return { status: r.status, body: await r.json() }
}
const memStorage = () => {
  const m = new Map()
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    key: (i) => [...m.keys()][i] ?? null,
    get length() {
      return m.size
    },
  }
}
const lockPath = (n) => path.join(dir, `${n}.lock`)
const ageLock = async (n) => {
  const old = new Date(Date.now() - LOCK_MS - 1000)
  await fs.utimes(lockPath(n), old, old)
}

beforeAll(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), 'kp-'))
  server = createApp({ dataDir: dir }).server()
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  base = `http://127.0.0.1:${server.address().port}`
  setApiBase(`${base}/api/projects`)
})
afterAll(async () => {
  server.close()
  await fs.rm(dir, { recursive: true, force: true })
})
beforeEach(async () => {
  for (const f of await fs.readdir(dir)) await fs.rm(path.join(dir, f))
  globalThis.localStorage = memStorage()
  setActivePinia(createPinia())
})

describe('server', () => {
  it('lists json files by name and checks names', async () => {
    await fs.writeFile(path.join(dir, 'Bad.json'), JSON.stringify({ version: SAVE_VERSION }))
    await fs.writeFile(path.join(dir, 'notiz.txt'), 'x')
    expect((await req('GET', '')).body).toEqual([{ name: 'Bad', lockedUntil: null }])
    expect((await req('GET', '/..%2Fetc')).status).toBe(400)
    expect((await req('POST', '', { name: 'a/b', data: { version: SAVE_VERSION } })).status).toBe(400)
    expect((await req('POST', '', { name: 'bad', data: { version: SAVE_VERSION } })).status).toBe(409)
    expect((await req('POST', '', { name: 'Neu', data: { version: 99 } })).status).toBe(400)
    expect((await req('GET', '/Fehlt')).status).toBe(404)
  })

  it('checks out, renews, checks in and expires locks', async () => {
    const data = { version: SAVE_VERSION }
    expect((await req('POST', '', { name: 'P', data, checkout: false })).status).toBe(201)
    const co = await req('POST', '/P/checkout')
    expect(co.status).toBe(200)
    expect(Date.parse(co.body.lockedUntil)).toBeGreaterThan(Date.now() + LOCK_MS - 5000)
    expect((await req('POST', '/P/checkout')).status).toBe(409)
    // abgelaufene Sperre wird beim nächsten Zugriff gelöscht
    await ageLock('P')
    expect((await req('GET', '')).body[0].lockedUntil).toBe(null)
    await expect(fs.stat(lockPath('P'))).rejects.toThrow()
    expect((await req('POST', '/P/checkout')).status).toBe(200)
    await ageLock('P')
    expect((await req('PUT', '/P', { data })).body.lockedUntil).toBeTruthy() // Speichern erneuert
    expect((await req('POST', '/P/checkin', { data })).body.lockedUntil).toBe(null)
    await expect(fs.stat(lockPath('P'))).rejects.toThrow()
  })

  it('renames with lock file and deletes', async () => {
    await req('POST', '', { name: 'Alt', data: { version: SAVE_VERSION }, checkout: true })
    await req('POST', '', { name: 'Andere', data: { version: SAVE_VERSION } })
    expect((await req('POST', '/Alt/rename', { name: 'ANDERE' })).status).toBe(409)
    expect((await req('POST', '/Alt/rename', { name: 'x?' })).status).toBe(400)
    expect((await req('POST', '/Alt/rename', { name: 'Neu Ä' })).body).toEqual({ name: 'Neu Ä' })
    expect((await fs.readdir(dir)).sort()).toEqual(['Andere.json', 'Neu Ä.json', 'Neu Ä.lock'])
    expect((await req('DELETE', `/${encodeURIComponent('Neu Ä')}`)).status).toBe(200)
    expect((await fs.readdir(dir)).sort()).toEqual(['Andere.json'])
  })
})

describe('store', () => {
  it('creates, edits, saves and checks in', async () => {
    const s = useDataStore()
    const name = await s.createProject(' Küche ', {}, 'umbau')
    expect(name).toBe('Küche')
    expect(s.editable).toBe(true)
    s.add('tasks', { title: 'Neu' })
    expect(s.cur.dirty).toBe(true)
    await s.save()
    expect(s.cur.dirty).toBe(false)
    expect(s.editable).toBe(true)
    await s.checkin()
    expect(s.editable).toBe(false)
    expect(() => s.add('tasks', { title: 'x' })).toThrow('nicht ausgecheckt')
    const file = JSON.parse(await fs.readFile(path.join(dir, 'Küche.json'), 'utf8'))
    expect(file.tasks.some((t) => t.title === 'Neu')).toBe(true)
    expect(file).not.toHaveProperty('name')
  })

  it('blocks checkout on a foreign lock and can unlock', async () => {
    await req('POST', '', { name: 'P', data: { version: SAVE_VERSION }, checkout: true })
    const s = useDataStore()
    await s.open('P')
    expect(s.cur.lockedUntil).toBeTruthy()
    await expect(s.checkout()).rejects.toThrow('anderen Gerät')
    await s.unlock()
    await s.checkout()
    expect(s.editable).toBe(true)
  })

  it('keeps offline edits and re-checks out an expired lock on save', async () => {
    const s = useDataStore()
    await s.createProject('Off')
    s.updateProject({ goal: 'offline' })
    // App neu starten nach Ablauf: Markierung weg, Änderungen bleiben
    setActivePinia(createPinia())
    const s2 = useDataStore()
    s2.init(Date.now() + LOCK_MS + 1)
    await ageLock('Off')
    await s2.open('Off')
    expect(s2.editable).toBe(false)
    expect(s2.cur.dirty).toBe(true)
    expect(s2.cur.data.project.goal).toBe('offline')
    await s2.checkout(() => false) // Server unverändert → lokale Änderungen bleiben ohne Rückfrage
    expect(s2.cur.data.project.goal).toBe('offline')
    // abgelaufen während der Bearbeitung → Speichern checkt neu aus
    s2.cur.checkedOutAt = Date.now() - LOCK_MS - 1
    await ageLock('Off')
    await s2.save()
    expect(s2.cur.dirty).toBe(false)
    expect(JSON.parse(await fs.readFile(path.join(dir, 'Off.json'), 'utf8')).project.goal).toBe('offline')
  })

  it('asks before replacing local edits with a newer server version', async () => {
    const s = useDataStore()
    await s.createProject('K')
    s.updateProject({ goal: 'lokal' })
    s.cur.checkedOutAt = null
    await req('DELETE', '/K/lock')
    await new Promise((r) => setTimeout(r, 15))
    await req('PUT', '/K', { data: { version: SAVE_VERSION, project: { goal: 'fremd' } } })
    await req('DELETE', '/K/lock')
    const keep = vi.fn(() => false)
    await s.checkout(keep)
    expect(keep).toHaveBeenCalled()
    expect(s.cur.data.project.goal).toBe('fremd')
    expect(s.cur.dirty).toBe(false)
  })

  it('renames, exports/imports and deletes', async () => {
    const s = useDataStore()
    await s.createProject('A')
    await expect(s.rename('a:b')).rejects.toThrow('nicht erlaubt')
    await s.rename('B')
    expect(s.list.map((p) => p.name)).toEqual(['B'])
    s.add('notes', { date: '2026-12-01', text: 'n' })
    const json = s.exportJson()
    s.remove('notes', s.cur.data.notes[0].id)
    s.importJson(json)
    expect(s.cur.data.notes).toHaveLength(1)
    expect(() => s.importJson('nope')).toThrow('kein gültiges JSON')
    await s.deleteProject()
    expect(await fs.readdir(dir)).toEqual([])
  })

  it('imports a version-1 save as separate projects', async () => {
    await req('POST', '', { name: 'Haus', data: { version: SAVE_VERSION } })
    const s = useDataStore()
    const v1 = { version: 1, projects: [{ id: '1', name: 'Haus', createdAt: 'x' }, { id: '2', name: 'Schule: Referat', createdAt: 'x' }] }
    const r = await s.importLegacy(JSON.stringify(v1))
    expect(r.created).toEqual(['Haus (2)', 'Schule- Referat'])
    expect(s.list.map((p) => p.name)).toEqual(['Haus', 'Haus (2)', 'Schule- Referat'])
  })
})
