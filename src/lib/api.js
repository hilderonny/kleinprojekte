// Zugriff auf den Server. Relativer Pfad, damit die App auch unter einem Unterpfad läuft.
let base = './api/projects'
export const setApiBase = (b) => (base = b)

export class ApiError extends Error {
  constructor(status, message, body = {}) {
    super(message)
    this.status = status
    this.body = body
  }
  get offline() {
    return this.status === 0
  }
}

async function call(method, path = '', body) {
  let res
  try {
    res = await fetch(base + path, {
      method,
      cache: 'no-store',
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError(0, 'Keine Verbindung zum Server.')
  }
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(res.status, json.error || `Serverfehler (${res.status}).`, json)
  return json
}

const p = (name, sub = '') => `/${encodeURIComponent(name)}${sub}`

export const api = {
  list: () => call('GET'),
  get: (name) => call('GET', p(name)),
  create: (name, data, checkout = true) => call('POST', '', { name, data, checkout }),
  save: (name, data) => call('PUT', p(name), { data }),
  remove: (name) => call('DELETE', p(name)),
  checkout: (name) => call('POST', p(name, '/checkout')),
  checkin: (name, data) => call('POST', p(name, '/checkin'), { data }),
  unlock: (name) => call('DELETE', p(name, '/lock')),
  rename: (name, to) => call('POST', p(name, '/rename'), { name: to }),
}
