import { describe, it, expect } from 'vitest'
import { progress, tasksByPhase, costSummary } from '../src/lib/planning.js'
import { formatDate, relative, parseMoney, addDays, daysBetween } from '../src/lib/dates.js'
import { loadProject, emptyProject, splitLegacySave, SAVE_VERSION, Task, Cost } from '../src/lib/schema.js'
import { projectFromTemplate } from '../src/lib/templates.js'
import { nameError, sanitizeName, sameName } from '../src/lib/names.js'
import { LOCK_MS, isExpired, remainingText } from '../src/lib/lock.js'
import { toVCard, toVCards, parseVCards } from '../src/lib/vcard.js'

const T = '2026-12-06'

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

describe('planning', () => {
  it('creates project from template with phases and tasks', () => {
    const d = projectFromTemplate('umbau', { color: '#123456' })
    expect(d.project.phases).toContain('Planung')
    expect(d.project.color).toBe('#123456')
    expect(d.tasks.length).toBeGreaterThan(5)
    expect(tasksByPhase(d.project.phases, d.tasks)[0].name).toBe('Planung')
  })

  it('computes progress and costs', () => {
    const d = emptyProject({ budget: 100 })
    d.tasks = [Task.parse({ id: '1', title: 'x', done: true }), Task.parse({ id: '2', title: 'y' })]
    expect(progress(d)).toEqual({ done: 1, total: 2, percent: 50 })
    d.costs = [Cost.parse({ id: 'a', title: 'a', amount: 70.1, date: T }), Cost.parse({ id: 'b', title: 'b', amount: 40.2, date: T, paid: false })]
    expect(costSummary(d)).toMatchObject({ total: 110.3, paid: 70.1, open: 40.2, remaining: -10.3, over: true })
  })
})

describe('names', () => {
  it('validates file names', () => {
    expect(nameError('Bad im Keller')).toBe(null)
    expect(nameError('Umbau 2026 (Küche)')).toBe(null)
    for (const bad of ['', '  ', ' x', 'a/b', 'a\\b', 'a:b', 'a?', 'a*', 'a|b', 'a"b', '<a>', '..', '.x', 'x.', 'CON', 'com1.txt', 'x'.repeat(101)])
      expect(nameError(bad), bad).toBeTruthy()
    expect(sanitizeName(' a/b: c. ')).toBe('a-b- c')
    expect(sanitizeName('..')).toBe('Projekt')
    expect(sanitizeName('nul')).toBe('nul-Projekt')
    expect(sameName('Bad', 'BAD')).toBe(true)
  })
})

describe('lock', () => {
  it('expires after 30 minutes', () => {
    const t = 1_000_000
    expect(isExpired(t, t + LOCK_MS - 1)).toBe(false)
    expect(isExpired(t, t + LOCK_MS)).toBe(true)
    expect(remainingText(t, t + 7 * 60000 + 1)).toBe('noch 23 Min.')
    expect(remainingText(t, t + LOCK_MS)).toBe('abgelaufen')
  })
})

describe('save format', () => {
  it('loads project files and rejects bad ones', () => {
    const d = projectFromTemplate('facharbeit')
    expect(loadProject(JSON.parse(JSON.stringify(d)))).toEqual(d)
    expect(() => loadProject({ version: SAVE_VERSION + 1 })).toThrow('neueren')
    expect(() => loadProject({ version: SAVE_VERSION, tasks: [{ id: 'x' }] })).toThrow('ungültige')
    expect(() => loadProject({ version: 1, projects: [] })).toThrow('Gesamtsicherung')
  })

  it('splits a version-1 save into project files', () => {
    const v1 = {
      version: 1,
      projects: [
        { id: 'p1', name: 'Haus', status: 'aktiv', budget: 5000, phases: ['A'], createdAt: 'x', goal: '', start: null, end: null, color: '#000' },
        { id: 'p2', name: 'Arbeit', createdAt: 'y' },
      ],
      tasks: [{ id: 't1', projectId: 'p1', title: 'T' }, { id: 't2', projectId: 'p2', title: 'U' }],
      costs: [{ id: 'c1', projectId: 'p1', title: 'K', amount: 5, date: T }],
      contacts: [{ id: 'k1', name: 'Max', projectIds: ['p1', 'p2'] }, { id: 'k2', name: 'Lose', projectIds: [] }],
    }
    const { projects, droppedContacts } = splitLegacySave(v1)
    expect(projects.map((p) => p.name)).toEqual(['Haus', 'Arbeit'])
    expect(projects[0].data.project.budget).toBe(5000)
    expect(projects[0].data.tasks).toEqual([expect.objectContaining({ id: 't1', title: 'T' })])
    expect(projects[0].data.tasks[0].projectId).toBeUndefined()
    expect(projects[1].data.contacts[0]).not.toHaveProperty('projectIds')
    expect(projects[1].data.contacts).toHaveLength(1)
    expect(droppedContacts).toBe(1)
    expect(() => splitLegacySave({ version: 2 })).toThrow()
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
