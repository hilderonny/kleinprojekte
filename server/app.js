// REST-Server: ein Projekt = eine JSON-Datei, Sperre = Lock-Datei daneben (Ablauf über deren Änderungszeit).
import http from 'node:http'
import fs from 'node:fs/promises'
import path from 'node:path'
import { nameError, sameName } from '../src/lib/names.js'
import { loadProject } from '../src/lib/schema.js'
import { LOCK_MS } from '../src/lib/lock.js'

const MAX_BODY = 5 * 1024 * 1024

class HttpError extends Error {
  constructor(status, message, extra = {}) {
    super(message)
    this.status = status
    this.extra = extra
  }
}

export function createApp({ dataDir, lockMs = LOCK_MS }) {
  const file = (name) => path.join(dataDir, `${name}.json`)
  const lockFile = (name) => path.join(dataDir, `${name}.lock`)
  const exists = (p) => fs.stat(p).then(() => true, () => false)

  async function names() {
    const entries = await fs.readdir(dataDir)
    return entries.filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).filter((n) => !nameError(n))
  }

  /** Ablaufzeit der Sperre (ISO) oder null; abgelaufene Lock-Dateien werden gelöscht. */
  async function lockState(name) {
    try {
      const { mtimeMs } = await fs.stat(lockFile(name))
      if (Date.now() < mtimeMs + lockMs) return new Date(mtimeMs + lockMs).toISOString()
      await fs.rm(lockFile(name), { force: true })
    } catch (e) {
      if (e.code !== 'ENOENT') throw e
    }
    return null
  }

  const writeLock = (name, flag = 'w') => fs.writeFile(lockFile(name), JSON.stringify({ checkedOutAt: new Date().toISOString() }), { flag })

  /** Atomar schreiben: erst temporäre Datei, dann umbenennen. */
  async function writeProject(name, raw) {
    let data
    try {
      data = loadProject(raw)
    } catch (e) {
      throw new HttpError(400, e.message)
    }
    const tmp = `${file(name)}.${process.pid}.${Date.now()}.tmp`
    await fs.writeFile(tmp, JSON.stringify(data, null, 2))
    await fs.rename(tmp, file(name))
    return (await fs.stat(file(name))).mtimeMs
  }

  async function mustExist(name) {
    if (!(await exists(file(name)))) throw new HttpError(404, `Projekt „${name}“ nicht gefunden.`)
  }

  async function assertFree(name, except = null) {
    const clash = (await names()).find((n) => n !== except && sameName(n, name))
    if (clash) throw new HttpError(409, `Ein Projekt „${clash}“ gibt es schon.`)
  }

  const routes = {
    'GET /': async () => {
      const list = await names()
      return Promise.all(list.map(async (name) => ({ name, lockedUntil: await lockState(name) })))
    },
    'POST /': async (_, body) => {
      const name = checkName(body?.name)
      await assertFree(name)
      await writeProject(name, body.data)
      if (body.checkout) await writeLock(name)
      return { status: 201, body: { name, modified: (await fs.stat(file(name))).mtimeMs, lockedUntil: await lockState(name) } }
    },
    'GET /:name': async (name) => {
      await mustExist(name)
      const [text, st, lockedUntil] = await Promise.all([fs.readFile(file(name), 'utf8'), fs.stat(file(name)), lockState(name)])
      return { name, data: JSON.parse(text), modified: st.mtimeMs, lockedUntil }
    },
    // Speichern: Datei schreiben und Sperre erneuern (Projekt bleibt ausgecheckt).
    'PUT /:name': async (name, body) => {
      await mustExist(name)
      const modified = await writeProject(name, body?.data)
      await writeLock(name)
      return { modified, lockedUntil: await lockState(name) }
    },
    'DELETE /:name': async (name) => {
      await mustExist(name)
      await fs.rm(lockFile(name), { force: true })
      await fs.rm(file(name))
      return { ok: true }
    },
    'POST /:name/checkout': async (name) => {
      await mustExist(name)
      const until = await lockState(name)
      if (until) throw new HttpError(409, 'Das Projekt ist auf einem anderen Gerät ausgecheckt.', { lockedUntil: until })
      try {
        await writeLock(name, 'wx')
      } catch (e) {
        if (e.code === 'EEXIST') throw new HttpError(409, 'Das Projekt ist auf einem anderen Gerät ausgecheckt.')
        throw e
      }
      return { modified: (await fs.stat(file(name))).mtimeMs, lockedUntil: await lockState(name) }
    },
    // Einchecken: speichern und Sperre entfernen.
    'POST /:name/checkin': async (name, body) => {
      await mustExist(name)
      const modified = await writeProject(name, body?.data)
      await fs.rm(lockFile(name), { force: true })
      return { modified, lockedUntil: null }
    },
    'DELETE /:name/lock': async (name) => {
      await mustExist(name)
      await fs.rm(lockFile(name), { force: true })
      return { lockedUntil: null }
    },
    'POST /:name/rename': async (name, body) => {
      await mustExist(name)
      const to = checkName(body?.name)
      if (to === name) return { name }
      await assertFree(to, name)
      await fs.rename(file(name), file(to))
      if (await exists(lockFile(name))) await fs.rename(lockFile(name), lockFile(to))
      return { name: to }
    },
  }

  function checkName(n) {
    const err = nameError(n)
    if (err) throw new HttpError(400, err)
    return n
  }

  async function readBody(req) {
    const chunks = []
    let size = 0
    for await (const c of req) {
      size += c.length
      if (size > MAX_BODY) throw new HttpError(413, 'Die Datei ist zu groß.')
      chunks.push(c)
    }
    if (!size) return null
    try {
      return JSON.parse(Buffer.concat(chunks).toString('utf8'))
    } catch {
      throw new HttpError(400, 'Ungültiges JSON.')
    }
  }

  async function handle(req, res) {
    const send = (status, body) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
      res.end(JSON.stringify(body))
    }
    try {
      const url = new URL(req.url, 'http://x')
      const m = url.pathname.match(/^\/api\/projects(?:\/([^/]+))?(?:\/(checkout|checkin|lock|rename))?\/?$/)
      if (!m) throw new HttpError(404, 'Unbekannte Adresse.')
      let name = null
      if (m[1]) {
        try {
          name = checkName(decodeURIComponent(m[1]))
        } catch (e) {
          throw e instanceof HttpError ? e : new HttpError(400, 'Ungültiger Name.')
        }
      }
      const key = `${req.method} /${name ? ':name' : ''}${m[2] ? `/${m[2]}` : ''}`
      const route = routes[key]
      if (!route) throw new HttpError(405, 'Methode nicht erlaubt.')
      const body = ['POST', 'PUT'].includes(req.method) ? await readBody(req) : null
      const out = await route(name, body)
      out?.status ? send(out.status, out.body) : send(200, out)
    } catch (e) {
      if (e instanceof HttpError) return send(e.status, { error: e.message, ...e.extra })
      console.error(e)
      send(500, { error: 'Interner Serverfehler.' })
    }
  }

  return { handle, server: () => http.createServer(handle) }
}
