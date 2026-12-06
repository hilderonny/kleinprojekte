// Datumshelfer. Speicherung ISO (JJJJ-MM-TT), Anzeige TT.MM.JJJJ.
export function isoToday(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export function addDays(iso, n) {
  const [y, m, d] = iso.split('-').map(Number)
  return isoToday(new Date(y, m - 1, d + n))
}

export function daysBetween(a, b) {
  const t = (iso) => Date.UTC(...iso.split('-').map((x, i) => (i === 1 ? x - 1 : +x)))
  return Math.round((t(b) - t(a)) / 86400000)
}

const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa']

export function formatDate(iso, { weekday = false } = {}) {
  if (!iso) return ''
  const [y, m, d] = iso.split('-')
  const s = `${d}.${m}.${y}`
  return weekday ? `${WD[new Date(+y, m - 1, +d).getDay()]}, ${s}` : s
}

/** Kurzer relativer Text: „heute“, „morgen“, „in 3 Tagen“, „seit 2 Tagen überfällig“. */
export function relative(iso, today) {
  const n = daysBetween(today, iso)
  if (n === 0) return 'heute'
  if (n === 1) return 'morgen'
  if (n === -1) return 'gestern'
  return n > 0 ? `in ${n} Tagen` : `vor ${-n} Tagen`
}

export function formatMoney(n) {
  return new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(n || 0)
}

/** „12,50“ / „1.200“ / „12.5“ → Zahl oder null. */
export function parseMoney(s) {
  if (typeof s === 'number') return s
  const t = String(s ?? '').trim().replace(/\s|€/g, '')
  if (!t) return null
  const norm = /,\d{1,2}$/.test(t) ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '')
  const n = Number(norm)
  return Number.isFinite(n) ? n : null
}
