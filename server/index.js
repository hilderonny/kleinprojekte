// Startet den Server. Zugriffsschutz (Basic Auth, HTTPS) übernimmt Caddy davor.
import fs from 'node:fs/promises'
import path from 'node:path'
import { createApp } from './app.js'

const dataDir = path.resolve(process.env.DATA_DIR || 'data')
const port = Number(process.env.PORT || 3000)
const host = process.env.HOST || '127.0.0.1'

await fs.mkdir(dataDir, { recursive: true })
createApp({ dataDir })
  .server()
  .listen(port, host, () => console.log(`Kleinprojekte-Server: http://${host}:${port}/api/projects (Daten: ${dataDir})`))
