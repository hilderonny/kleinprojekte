# Architektur

Client (Vue-PWA) + kleiner Node-Server ohne Abhängigkeiten außer Zod. Zugriffsschutz und HTTPS macht Caddy davor (Basic Auth), siehe `docs/Caddyfile.example`.

- `server/app.js` – REST-API, Dateizugriff, Sperren. `server/index.js` startet sie (`DATA_DIR`, `PORT`, `HOST`, Standard `data/`, `3000`, `127.0.0.1`).
- `src/lib/schema.js` – Format einer Projektdatei (Zod), `SAVE_VERSION`, Migrationen, `loadProject`, `splitLegacySave` (alte Gesamtsicherung v1). Client und Server prüfen damit.
- `src/lib/names.js` – erlaubte Projekt-/Dateinamen (`nameError`), gilt in Client und Server.
- `src/lib/lock.js` – Sperrdauer (30 Min.) und Restzeit.
- `src/lib/api.js` – HTTP-Aufrufe. `src/stores/data.js` – einzige Schreibstelle, lokale Kopie im `localStorage`.
- `src/lib/planning.js` – Fortschritt, Phasen, Kosten eines Projekts.

## Dateien auf dem Server
`data/<Projektname>.json` – ein Projekt. Die Projektliste ist die Liste dieser Dateien ohne Endung.
`data/<Projektname>.lock` – Sperre („ausgecheckt“). Läuft 30 Minuten nach ihrer Änderungszeit ab; abgelaufene Lock-Dateien löscht der Server beim nächsten Zugriff.
Geschrieben wird atomar (temporäre Datei, dann umbenennen).

## API (`/api/projects`)
| Aufruf | Wirkung |
|---|---|
| `GET /` | Liste `[{ name, lockedUntil }]` |
| `POST /` `{ name, data, checkout }` | anlegen (409 bei gleichem Namen, ohne Groß/Klein) |
| `GET /:name` | `{ data, modified, lockedUntil }` |
| `PUT /:name` `{ data }` | speichern, Sperre erneuern |
| `DELETE /:name` | löschen (samt Sperre) |
| `POST /:name/checkout` | Sperre anlegen, 409 wenn gesperrt |
| `POST /:name/checkin` `{ data }` | speichern, Sperre entfernen |
| `DELETE /:name/lock` | Sperre aufheben |
| `POST /:name/rename` `{ name }` | Datei und Sperre umbenennen |

## Auschecken / Einchecken
- Die Sperre ist nur eine Markierung (kein Token): Der Server prüft beim Auschecken, ob eine gültige Sperre existiert. Speichern ist serverseitig immer erlaubt; der Client lässt nur bearbeiten, wenn er selbst ausgecheckt hat.
- Der Client merkt sich den Auscheck-Zeitpunkt im `localStorage`. Beim App-Start werden abgelaufene Markierungen aufgehoben; ungespeicherte Änderungen bleiben erhalten.
- Ist die eigene Sperre beim Speichern/Einchecken abgelaufen, checkt der Client neu aus. Hat inzwischen jemand anderes den Stand auf dem Server geändert, wird gefragt, ob die lokalen Änderungen behalten werden.
- Bearbeiten offline ist möglich, solange ausgecheckt; Speichern braucht Verbindung.

## Datenmodell (Projektdatei, Version 2)
| Teil | Felder |
|---|---|
| project | goal, start, end, status (aktiv/pausiert/fertig), color, budget, phases[], createdAt |
| tasks | title, due, done, doneAt, who, phase, note |
| appointments | title, date, time, place, note |
| notes | date, text |
| costs | title, amount, date, paid, note |
| contacts | name, role, phone, email, address, note |

Der Projektname steht nicht in der Datei, er ist der Dateiname. Kontakte gehören zum jeweiligen Projekt.
