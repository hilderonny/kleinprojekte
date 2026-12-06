// vCard 3.0 lesen/schreiben – Austausch mit dem Adressbuch des Smartphones.
const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1')
const unesc = (s) => s.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1')

export function toVCard(c) {
  const lines = ['BEGIN:VCARD', 'VERSION:3.0', `FN:${esc(c.name)}`, `N:${esc(c.name)};;;;`]
  if (c.role) lines.push(`TITLE:${esc(c.role)}`)
  if (c.phone) lines.push(`TEL;TYPE=CELL:${esc(c.phone)}`)
  if (c.email) lines.push(`EMAIL:${esc(c.email)}`)
  if (c.address) lines.push(`ADR:;;${esc(c.address)};;;;`)
  if (c.note) lines.push(`NOTE:${esc(c.note)}`)
  lines.push('END:VCARD')
  return lines.join('\r\n')
}

export function toVCards(list) {
  return list.map(toVCard).join('\r\n') + '\r\n'
}

/** Liest eine oder mehrere vCards; liefert Kontakte ohne id. */
export function parseVCards(text) {
  const unfolded = text.replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '')
  const out = []
  let cur = null
  for (const line of unfolded.split('\n')) {
    const up = line.toUpperCase()
    if (up.startsWith('BEGIN:VCARD')) cur = { name: '', role: '', phone: '', email: '', address: '', note: '' }
    else if (up.startsWith('END:VCARD')) {
      if (cur?.name) out.push(cur)
      cur = null
    } else if (cur) {
      const i = line.indexOf(':')
      if (i < 0) continue
      const key = line.slice(0, i).split(';')[0].split('.').pop().toUpperCase()
      const val = line.slice(i + 1)
      if (key === 'FN') cur.name = unesc(val).trim()
      else if (key === 'N' && !cur.name)
        cur.name = val.split(';').slice(0, 2).reverse().map(unesc).join(' ').trim()
      else if (key === 'TITLE' || (key === 'ORG' && !cur.role)) cur.role = unesc(val.split(';')[0])
      else if (key === 'TEL' && !cur.phone) cur.phone = unesc(val)
      else if (key === 'EMAIL' && !cur.email) cur.email = unesc(val)
      else if (key === 'ADR' && !cur.address)
        cur.address = val.split(';').map(unesc).filter(Boolean).join(', ')
      else if (key === 'NOTE') cur.note = unesc(val)
    }
  }
  return out
}
