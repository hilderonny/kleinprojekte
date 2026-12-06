// Gerätefunktionen: Datei teilen/speichern, Datei lesen, Kontaktauswahl.

/** Teilt eine Datei (Smartphone-Teilen-Menü) oder lädt sie herunter. */
export async function shareOrDownload(filename, text, type) {
  const file = new File([text], filename, { type })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename })
      return 'shared'
    } catch (e) {
      if (e.name === 'AbortError') return 'aborted'
    }
  }
  const url = URL.createObjectURL(file)
  const a = Object.assign(document.createElement('a'), { href: url, download: filename })
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return 'downloaded'
}

export function pickFile(accept) {
  return new Promise((resolve) => {
    const input = Object.assign(document.createElement('input'), { type: 'file', accept })
    input.onchange = async () => resolve(input.files[0] ? await input.files[0].text() : null)
    input.click()
  })
}

/** Kontaktauswahl des Telefons (Android/Chrome). */
export const canPickContacts = () => 'contacts' in navigator && 'select' in (navigator.contacts ?? {})

export async function pickContacts() {
  const props = ['name', 'tel', 'email', 'address']
  const supported = (await navigator.contacts.getProperties?.()) ?? props
  const res = await navigator.contacts.select(props.filter((p) => supported.includes(p)), { multiple: true })
  return res
    .map((c) => ({
      name: c.name?.[0] ?? '',
      phone: c.tel?.[0] ?? '',
      email: c.email?.[0] ?? '',
      address: c.address?.[0] ? [c.address[0].addressLine?.join(' '), c.address[0].postalCode, c.address[0].city].filter(Boolean).join(', ') : '',
      role: '',
      note: '',
    }))
    .filter((c) => c.name)
}
