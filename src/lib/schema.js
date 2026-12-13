// Datenformat einer Projektdatei (einzige Quelle der Wahrheit).
// Eine Datei = ein Projekt; der Projektname ist der Dateiname und steht nicht in der Datei.
import { z } from 'zod'

export const SAVE_VERSION = 2

const id = z.string().min(1)
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const optDate = isoDate.nullable().default(null)
const text = z.string().default('')

export const STATUS = ['aktiv', 'pausiert', 'fertig']

export const newId = () =>
  globalThis.crypto?.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36)

export const ProjectInfo = z.object({
  goal: text,
  start: optDate,
  end: optDate,
  status: z.enum(STATUS).default('aktiv'),
  color: z.string().default('#2f6f4f'),
  budget: z.number().nonnegative().nullable().default(null),
  phases: z.array(z.string()).default([]),
  createdAt: z.string().default(() => new Date().toISOString()),
})

export const Task = z.object({
  id,
  title: z.string().min(1),
  due: optDate,
  done: z.boolean().default(false),
  doneAt: optDate,
  who: text,
  phase: text,
  note: text,
})

export const Appointment = z.object({
  id,
  title: z.string().min(1),
  date: isoDate,
  time: text,
  place: text,
  note: text,
})

export const Note = z.object({ id, date: isoDate, text: z.string().min(1) })

export const Cost = z.object({
  id,
  date: isoDate,
  title: z.string().min(1),
  amount: z.number(),
  paid: z.boolean().default(true),
  note: text,
})

export const Contact = z.object({
  id,
  name: z.string().min(1),
  role: text,
  phone: text,
  email: text,
  address: text,
  note: text,
})

export const KINDS = {
  tasks: Task,
  appointments: Appointment,
  notes: Note,
  costs: Cost,
  contacts: Contact,
}

export const ProjectFile = z.object({
  version: z.literal(SAVE_VERSION),
  project: ProjectInfo.default(() => ProjectInfo.parse({})),
  ...Object.fromEntries(Object.entries(KINDS).map(([k, s]) => [k, z.array(s).default([])])),
})

export function emptyProject(info = {}) {
  return ProjectFile.parse({ version: SAVE_VERSION, project: info })
}

// Migrationen: MIGRATIONS[n] hebt Version n auf n+1.
// Version 1 war eine Gesamtsicherung aller Projekte → splitLegacySave statt Migration.
const MIGRATIONS = {}

const isLegacy = (raw) => Number(raw.version) === 1 || Array.isArray(raw.projects)

/** Prüft und migriert eine Projektdatei; wirft bei ungültigem Inhalt. */
export function loadProject(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('Keine gültige Datei.')
  if (isLegacy(raw)) throw new Error('Das ist eine Gesamtsicherung der alten App-Version. Bitte unter „Mehr“ importieren.')
  let data = raw
  let v = Number(data.version ?? 0)
  if (v > SAVE_VERSION) throw new Error('Die Datei stammt aus einer neueren App-Version.')
  while (v < SAVE_VERSION) {
    const m = MIGRATIONS[v]
    if (!m) throw new Error(`Version ${v} wird nicht unterstützt.`)
    data = m(data)
    v += 1
  }
  const parsed = ProjectFile.safeParse({ ...data, version: SAVE_VERSION })
  if (!parsed.success) throw new Error('Die Datei enthält ungültige Daten.')
  return parsed.data
}

/** Zerlegt eine alte Gesamtsicherung (Version 1) in einzelne Projektdateien. */
export function splitLegacySave(raw) {
  if (!raw || typeof raw !== 'object' || !isLegacy(raw)) throw new Error('Keine Sicherung der alten App-Version.')
  const of = (kind, pid) => (raw[kind] ?? []).filter((x) => x.projectId === pid)
  const linked = new Set()
  const projects = (raw.projects ?? []).map((p) => {
    const contacts = (raw.contacts ?? []).filter((c) => (c.projectIds ?? []).includes(p.id))
    contacts.forEach((c) => linked.add(c))
    const parsed = ProjectFile.safeParse({
      version: SAVE_VERSION,
      project: p,
      tasks: of('tasks', p.id),
      appointments: of('appointments', p.id),
      notes: of('notes', p.id),
      costs: of('costs', p.id),
      contacts,
    })
    if (!parsed.success) throw new Error(`Projekt „${p.name}“ enthält ungültige Daten.`)
    return { name: String(p.name ?? ''), data: parsed.data }
  })
  return { projects, droppedContacts: (raw.contacts ?? []).length - linked.size }
}
