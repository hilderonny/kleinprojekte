# CLAUDE.md – Kleinprojekte

## Goal
Simple mobile-first PWA for managing **private small projects** (home renovation, school papers, studies). Single user, several devices: each project is one JSON file on a small Node server. Abgespeckter Ableger von `hilderonny/projektleitung`: only what is really needed.

## Tech stack
Vue 3 (`<script setup>`) · Vite · Pinia · Vue Router (hash history) · vite-plugin-pwa · Zod · Vitest. Node ≥ 22. Server: plain `node:http` (`server/`), no framework, no database. Auth/HTTPS by Caddy (Basic Auth) in front.

## Commands
```
npm install
npm run server   # API on 127.0.0.1:3000 (DATA_DIR, PORT, HOST)
npm run dev      # dev server, proxies /api
npm run build    # → dist/
npm test         # vitest
npm run icons    # PNG icons from public/icon.svg (Playwright)
```
Deployment: self-hosted (`npm run build` + `npm start` behind Caddy, see `docs/Caddyfile.example`). CI: `.github/workflows/ci.yml`.

## Scope (keep it small)
Projects (status, goal, dates, budget, phases, colour) · tasks (due, done, who, phase) · appointments · notes · costs (budget vs. actual, paid/open) · contacts (per project) · check-out/check-in locking · download/upload of a single project JSON.
Server: one file `<name>.json` per project (project list = file names), lock file `<name>.lock` (expires 30 min after its mtime, renewed on save). Lock is a plain marker, no token.
Do not build: own login (Caddy does Basic Auth), database, multi-user, cross-project views, risks/RACI/stakeholders/change requests/audit log, notifications, autosave.

## Conventions
- UI German, informal-neutral wording (no „Sie“ forms needed; prefer labels). Code, identifiers, commits English; comments short German.
- **Schema is the single source of truth:** `src/lib/schema.js` (Zod), used by client and server. Changing the file shape → bump `SAVE_VERSION` + migration in `MIGRATIONS` (old project files must still load). Version-1 full saves are imported via `splitLegacySave`.
- **Project names are file names:** validate with `nameError` (`src/lib/names.js`) in client and server.
- **Data access only via `src/stores/data.js`** (`open/checkout/save/checkin/unlock/discard/rename/createProject/deleteProject/add/update/remove/updateProject/toggleTask/importContacts/exportJson/importJson`). HTTP only in `src/lib/api.js`. Local copy per project in `localStorage` (`kleinprojekte:p:<name>`) for offline use.
- **Logic only in `src/lib/`** (pure, tested in `test/`): `planning.js` (progress, phases, costs), `lock.js`, `names.js`, `dates.js`, `vcard.js`, `templates.js`. Components don't compute. Server + store are tested together in `test/server.test.js`.
- Forms are declared in `src/lib/forms.js` and rendered by `components/EditSheet.vue`. New field → schema + forms + (if shown) view.
- Dates stored ISO, shown `TT.MM.JJJJ`. Status never by colour alone (symbol + text). Touch targets ≥ 44 px, works at 360 px width, dark mode via `prefers-color-scheme`.
- Contacts ↔ phone: import via Contact Picker API (Android/Chrome) or `.vcf`; export as `.vcf` via share sheet. True two-way sync is impossible for web apps.
- Before commit: `npm test` and `npm run build` green.
