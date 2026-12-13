// Auscheck-Sperre: 30 Minuten ab Auschecken bzw. letztem Speichern.
export const LOCK_MS = 30 * 60 * 1000

export const lockExpires = (since) => since + LOCK_MS
export const isExpired = (since, now = Date.now()) => now >= lockExpires(since)

/** Restzeit als Text: „noch 23 Min.“ / „abgelaufen“. */
export function remainingText(since, now = Date.now()) {
  const ms = lockExpires(since) - now
  if (ms <= 0) return 'abgelaufen'
  return `noch ${Math.ceil(ms / 60000)} Min.`
}

/** Uhrzeit HH:MM aus ISO-Zeitpunkt oder Millisekunden. */
export function formatTime(t) {
  if (t == null) return ''
  return new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })
}
