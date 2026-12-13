// Planungslogik eines Projekts: Fortschritt, Phasen, Kosten. Rein und deterministisch.
const byDate = (key) => (a, b) => (a[key] || '9999').localeCompare(b[key] || '9999')

export function progress(data) {
  const done = data.tasks.filter((t) => t.done).length
  const total = data.tasks.length
  return { done, total, percent: total ? Math.round((done / total) * 100) : 0 }
}

/** Aufgaben nach Phase gruppiert (Reihenfolge der Projektphasen, dann „Ohne Phase“). */
export function tasksByPhase(phases, tasks, { showDone = false } = {}) {
  const list = tasks
    .filter((t) => showDone || !t.done)
    .sort((a, b) => Number(a.done) - Number(b.done) || byDate('due')(a, b))
  const names = [...phases, ...new Set(list.map((t) => t.phase).filter((p) => p && !phases.includes(p)))]
  const groups = names.map((name) => ({ name, tasks: list.filter((t) => t.phase === name) }))
  groups.push({ name: '', tasks: list.filter((t) => !t.phase || !names.includes(t.phase)) })
  return groups.filter((g) => g.tasks.length)
}

export function costSummary(data) {
  const sum = (l) => Math.round(l.reduce((s, c) => s + c.amount, 0) * 100) / 100
  const total = sum(data.costs)
  const paid = sum(data.costs.filter((c) => c.paid))
  const budget = data.project.budget ?? null
  return {
    total,
    paid,
    open: Math.round((total - paid) * 100) / 100,
    budget,
    remaining: budget == null ? null : Math.round((budget - total) * 100) / 100,
    over: budget != null && total > budget,
  }
}
