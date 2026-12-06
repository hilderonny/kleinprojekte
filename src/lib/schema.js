// Datenformat des Speicherstands (einzige Quelle der Wahrheit).
import { z } from 'zod'

export const SAVE_VERSION = 1

const id = z.string().min(1)
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const optDate = isoDate.nullable().default(null)
const text = z.string().default('')

export const STATUS = ['aktiv', 'pausiert', 'fertig']

export const Project = z.object({
  id,
  name: z.string().min(1),
  goal: text,
  start: optDate,
  end: optDate,
  status: z.enum(STATUS).default('aktiv'),
  color: z.string().default('#2f6f4f'),
  budget: z.number().nonnegative().nullable().default(null),
  phases: z.array(z.string()).default([]),
  createdAt: z.string(),
})

export const Task = z.object({
  id,
  projectId: id,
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
  projectId: id,
  title: z.string().min(1),
  date: isoDate,
  time: text,
  place: text,
  note: text,
})

export const Note = z.object({ id, projectId: id, date: isoDate, text: z.string().min(1) })

export const Cost = z.object({
  id,
  projectId: id,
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
  projectIds: z.array(id).default([]),
})

export const KINDS = {
  projects: Project,
  tasks: Task,
  appointments: Appointment,
  notes: Note,
  costs: Cost,
  contacts: Contact,
}

export const Save = z.object({
  version: z.literal(SAVE_VERSION),
  ...Object.fromEntries(Object.entries(KINDS).map(([k, s]) => [k, z.array(s).default([])])),
})

export function emptySave() {
  return Save.parse({ version: SAVE_VERSION })
}

// Migrationen: MIGRATIONS[n] hebt Version n auf n+1.
const MIGRATIONS = {}

/** Prüft und migriert rohe Daten; wirft bei ungültigem Inhalt. */
export function loadSave(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('Keine gültige Datei.')
  let data = raw
  let v = Number(data.version ?? 0)
  if (v > SAVE_VERSION) throw new Error('Die Datei stammt aus einer neueren App-Version.')
  while (v < SAVE_VERSION) {
    const m = MIGRATIONS[v]
    if (!m) throw new Error(`Version ${v} wird nicht unterstützt.`)
    data = m(data)
    v += 1
  }
  const parsed = Save.safeParse({ ...data, version: SAVE_VERSION })
  if (!parsed.success) throw new Error('Die Datei enthält ungültige Daten.')
  return parsed.data
}
