import { describe, it, expect, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useDataStore } from '../src/stores/data.js'
import { agenda, progress, tasksByPhase, costSummary } from '../src/lib/planning.js'
import { formatDate, relative, parseMoney, addDays, daysBetween } from '../src/lib/dates.js'
import { loadSave, emptySave, SAVE_VERSION } from '../src/lib/schema.js'
import { toVCard, toVCards, parseVCards } from '../src/lib/vcard.js'

const T = '2026-12-06'
let s
beforeEach(() => {
  setActivePinia(createPinia())
  s = useDataStore()
})

describe('dates', () => {
  it('formats and computes', () => {
    expect(formatDate('2026-01-05')).toBe('05.01.2026')
    expect(formatDate(T, { weekday: true })).toBe('So, 06.12.2026')
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2)
    expect(relative(T, T)).toBe('heute')
    expect(relative('2026-12-09', T)).toBe('in 3 Tagen')
  })
  it('parses money', () => {
    expect(parseMoney('12,50')).toBe(12.5)
    expect(parseMoney('1.200,00 €')).toBe(1200)
    expect(parseMoney('1200.5')).toBe(1200.5)
    expect(parseMoney('')).toBe(null)
    expect(parseMoney('abc')).toBe(null)
  })
})

describe('store + planning', () => {
  it('creates project from template with phases and tasks', () => {
    const p = s.createProject({ name: 'Bad' }, 'umbau')
    expect(p.phases).toContain('Planung')
    expect(s.data.tasks.filter((t) => t.projectId === p.id).length).toBeGreaterThan(5)
    const groups = tasksByPhase(p, s.data.tasks)
    expect(groups[0].name).toBe('Planung')
  })

  it('builds agenda only from active projects', () => {
    const a = s.createProject({ name: 'A' })
    const b = s.createProject({ name: 'B', status: 'pausiert' })
    s.add('tasks', { projectId: a.id, title: 'alt', due: '2026-12-01' })
    s.add('tasks', { projectId: a.id, title: 'heute', due: T })
    s.add('tasks', { projectId: a.id, title: 'bald', due: '2026-12-10' })
    s.add('tasks', { projectId: a.id, title: 'später', due: '2027-02-01' })
    s.add('tasks', { projectId: b.id, title: 'pausiert', due: T })
    s.add('appointments', { projectId: a.id, title: 'Termin', date: '2026-12-20' })
    const g = agenda(s.data, T)
    expect(g.overdue.map((t) => t.title)).toEqual(['alt'])
    expect(g.today.map((t) => t.title)).toEqual(['heute'])
    expect(g.soon.map((t) => t.title)).toEqual(['bald'])
    expect(g.appointments).toHaveLength(1)
  })

  it('toggles tasks and computes progress', () => {
    const p = s.createProject({ name: 'P' })
    const t = s.add('tasks', { projectId: p.id, title: 'x' })
    s.add('tasks', { projectId: p.id, title: 'y' })
    s.toggleTask(t.id, T)
    expect(s.get('tasks', t.id)).toMatchObject({ done: true, doneAt: T })
    expect(progress(s.data, p.id)).toEqual({ done: 1, total: 2, percent: 50 })
  })

  it('sums costs against budget', () => {
    const p = s.createProject({ name: 'P', budget: 100 })
    s.add('costs', { projectId: p.id, title: 'a', amount: 70.1, date: T })
    s.add('costs', { projectId: p.id, title: 'b', amount: 40.2, date: T, paid: false })
    expect(costSummary(s.data, p.id)).toMatchObject({ total: 110.3, paid: 70.1, open: 40.2, remaining: -10.3, over: true })
  })

  it('deletes project with its data and unlinks contacts', () => {
    const p = s.createProject({ name: 'P' }, 'facharbeit')
    s.add('notes', { projectId: p.id, date: T, text: 'n' })
    const c = s.add('contacts', { name: 'Max', projectIds: [p.id] })
    s.remove('projects', p.id)
    expect(s.data.tasks).toHaveLength(0)
    expect(s.data.notes).toHaveLength(0)
    expect(s.get('contacts', c.id).projectIds).toEqual([])
  })

  it('imports contacts without duplicates', () => {
    const p = s.createProject({ name: 'P' })
    expect(s.importContacts([{ name: 'A', phone: '1' }, { name: 'B', phone: '2' }])).toBe(2)
    expect(s.importContacts([{ name: 'A', phone: '1' }], p.id)).toBe(0)
    expect(s.data.contacts.find((c) => c.name === 'A').projectIds).toEqual([p.id])
  })

  it('rejects invalid input', () => {
    expect(() => s.add('tasks', { title: '' })).toThrow()
  })
})

describe('save format', () => {
  it('round-trips export/import', () => {
    const p = s.createProject({ name: 'Haus', budget: 5000 }, 'umbau')
    s.add('contacts', { name: 'Fliesenleger', phone: '0170', projectIds: [p.id] })
    const json = s.exportJson()
    expect(s.meta.lastExport).toBeTruthy()
    s.reset()
    expect(s.data.projects).toHaveLength(0)
    s.importJson(json)
    expect(s.data.projects[0].name).toBe('Haus')
    expect(s.data.contacts).toHaveLength(1)
  })
  it('rejects bad files', () => {
    expect(() => s.importJson('nope')).toThrow('kein gültiges JSON')
    expect(() => loadSave({ version: SAVE_VERSION + 1 })).toThrow('neueren')
    expect(() => loadSave({ version: SAVE_VERSION, projects: [{ id: 'x' }] })).toThrow('ungültige')
    expect(loadSave(emptySave()).projects).toEqual([])
  })
})

describe('vcard', () => {
  it('round-trips', () => {
    const c = { name: 'Erika Muster', role: 'Elektro, GmbH', phone: '+49 170 123', email: 'e@x.de', address: 'Weg 1', note: 'a;b\nc' }
    const back = parseVCards(toVCards([c, { ...c, name: 'Zwei' }]))
    expect(back).toHaveLength(2)
    expect(back[0]).toMatchObject(c)
    expect(toVCard(c)).toContain('TEL;TYPE=CELL:+49 170 123')
  })
  it('reads phone exports with N only and folded lines', () => {
    const v = 'BEGIN:VCARD\r\nVERSION:2.1\r\nN:Muster;Hans;;;\r\nitem1.TEL;CELL:0171\r\nEMAIL;HOME:h@x.\r\n de\r\nEND:VCARD\r\n'
    expect(parseVCards(v)).toEqual([{ name: 'Hans Muster', role: '', phone: '0171', email: 'h@x.de', address: '', note: '' }])
  })
})
