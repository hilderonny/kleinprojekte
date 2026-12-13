# Kleinprojekte

Schlanke Web-App (PWA) für private Kleinprojekte – z. B. Umbau am Haus, Facharbeit, Studium. Die Projekte liegen als JSON-Dateien auf einem eigenen kleinen Node-Server und sind von allen Geräten aus erreichbar.

## Funktionen
- **Projekte** mit Vorlagen (Umbau, Facharbeit, Studium), Phasen, Fortschritt, Status – je Projekt eine Datei `<Name>.json`
- **Auschecken / Einchecken**: Sperre gegen gleichzeitiges Bearbeiten (30 Minuten, erneuert sich beim Speichern), „Sperre aufheben“ für vergessene Sperren
- **Aufgaben**, **Termine**, **Notizen**, **Kosten** (bezahlt/offen, Budget) und **Kontakte** je Projekt
- Offline: zuletzt geladener Stand lesbar, ausgecheckte Projekte bearbeitbar
- Projektdatei als JSON herunterladen und wieder einspielen

## Betrieb
```
npm ci
npm run build                     # → dist/
DATA_DIR=/srv/kleinprojekte/data npm start   # API auf 127.0.0.1:3000
```
Caddy liefert `dist/` aus, leitet `/api/*` an den Node-Server weiter und schützt alles per Basic Auth – siehe `docs/Caddyfile.example`. Der Server lauscht standardmäßig nur auf `127.0.0.1`.

## Entwicklung
```
npm install
npm run server   # API (Daten in ./data)
npm run dev      # Vite, leitet /api an den Server weiter
npm test
```
