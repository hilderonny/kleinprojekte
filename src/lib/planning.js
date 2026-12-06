// Planungslogik: Heute-Ansicht, Fortschritt, Kosten. Rein und deterministisch.
import { addDays } from './dates.js'

const byDate = (key) => (a, b) => (a[key] || '9999').localeCompare(b[key] || '9999')

export function activeProjectIds(data) {
  return new Set(data.projects.filter((p) => p.status === 'aktiv').map((p) => p.id))
}

/** Überblick für „Heute“ über alle aktiven Projekte. */
export function agenda(data, today, horizon = 7) {
  const ids = activeProjectIds(data)
  const until = addDays(today, horizon)
  const open = data.tasks.filter((t) => !t.done && ids.has(t.projectId))
  return {
    overdue: open.filter((t) => t.due && t.due < today).sort(byDate('due')),
    today: open.filter((t) => t.due === today),
    soon: open.filter((t) => t.due && t.due > today && t.due <= until).sort(byDate('due')),
    appointments: data.appointments
      .filter((a) => ids.has(a.projectId) && a.date >= today && a.date <= addDays(today, 30))
      .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)),
  }
}

export function progress(data, projectId) {
  const tasks = data.tasks.filter((t) => t.projectId === projectId)
  const done = tasks.filter((t) => t.done).length
  return { done, total: tasks.length, percent: tasks.length ? Math.round((done / tasks.length) * 100) : 0 }
}

/** Offene Aufgaben nach Phase gruppiert (Reihenfolge der Projektphasen, dann „Ohne Phase“). */
export function tasksByPhase(project, tasks, { showDone = false } = {}) {
  const list = tasks
    .filter((t) => t.projectId === project.id && (showDone || !t.done))
    .sort((a, b) => Number(a.done) - Number(b.done) || byDate('due')(a, b))
  const names = [...project.phases, ...new Set(list.map((t) => t.phase).filter((p) => p && !project.phases.includes(p)))]
  const groups = names.map((name) => ({ name, tasks: list.filter((t) => t.phase === name) }))
  groups.push({ name: '', tasks: list.filter((t) => !t.phase || !names.includes(t.phase)) })
  return groups.filter((g) => g.tasks.length)
}

export function costSummary(data, projectId) {
  const project = data.projects.find((p) => p.id === projectId)
  const costs = data.costs.filter((c) => c.projectId === projectId)
  const sum = (l) => Math.round(l.reduce((s, c) => s + c.amount, 0) * 100) / 100
  const total = sum(costs)
  const paid = sum(costs.filter((c) => c.paid))
  const budget = project?.budget ?? null
  return {
    total,
    paid,
    open: Math.round((total - paid) * 100) / 100,
    budget,
    remaining: budget == null ? null : Math.round((budget - total) * 100) / 100,
    over: budget != null && total > budget,
  }
}
