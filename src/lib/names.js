// Projektnamen = Dateinamen auf dem Server. Prüfung gilt in Client und Server.
const INVALID = /[<>:"/\\|?*\u0000-\u001f\u007f]/
const RESERVED = /^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i
export const MAX_NAME = 100

/** Fehlertext oder null, wenn der Name als Dateiname taugt. */
export function nameError(name) {
  const n = typeof name === 'string' ? name : ''
  if (!n.trim()) return 'Bitte einen Namen eingeben.'
  if (n !== n.trim()) return 'Der Name darf nicht mit Leerzeichen beginnen oder enden.'
  if (n.length > MAX_NAME) return `Der Name ist zu lang (höchstens ${MAX_NAME} Zeichen).`
  if (INVALID.test(n)) return 'Diese Zeichen sind nicht erlaubt: < > : " / \\ | ? *'
  if (n.startsWith('.') || n.endsWith('.')) return 'Der Name darf nicht mit einem Punkt beginnen oder enden.'
  if (RESERVED.test(n)) return 'Dieser Name ist als Dateiname reserviert.'
  return null
}

/** Eingabe vereinheitlichen (Leerzeichen am Rand, Unicode-Normalform). */
export const cleanName = (s) => String(s ?? '').trim().normalize('NFC')

/** Macht aus beliebigem Text einen gültigen Namen (für alte Sicherungen). */
export function sanitizeName(s) {
  let n = cleanName(s)
    .replace(new RegExp(INVALID.source, 'g'), '-')
    .replace(/^[.\s]+|[.\s]+$/g, '')
    .slice(0, MAX_NAME)
    .trim()
  if (!n) n = 'Projekt'
  if (RESERVED.test(n)) n = `${n}-Projekt`
  return n
}

export const sameName = (a, b) => a.toLocaleLowerCase('de') === b.toLocaleLowerCase('de')
