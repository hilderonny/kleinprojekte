# CLAUDE.md – Kleinprojekte

## Goal
Simple mobile-first PWA for managing **private small projects** (home renovation, school papers, studies). Single user, data stays on the device. Abgespeckter Ableger von `hilderonny/projektleitung`: only what is really needed.

## Tech stack
Vue 3 (`<script setup>`) · Vite · Pinia · Vue Router (hash history) · vite-plugin-pwa · Zod · Vitest. Node ≥ 22. No backend.

## Commands
```
npm install
npm run dev      # dev server
npm run build    # → dist/
npm test         # vitest
npm run icons    # PNG icons from public/icon.svg (Playwright)
```
Deployment: push to `main` → GitHub Pages (`.github/workflows/deploy.yml`).

## Scope (keep it small)
Projects (status, goal, dates, budget, phases, colour) · tasks (due, done, who, phase) · appointments · notes · costs (budget vs. actual, paid/open) · contacts (shared across projects, linked via `projectIds`) · "Heute" view · JSON backup.
Do not build: login, server, cloud sync, multi-user, risks/RACI/stakeholders/change requests/audit log, notifications.

## Conventions
- UI German, informal-neutral wording (no „Sie“ forms needed; prefer labels). Code, identifiers, commits English; comments short German.
- **Schema is the single source of truth:** `src/lib/schema.js` (Zod). Changing the save shape → bump `SAVE_VERSION` + migration in `MIGRATIONS` (old saves and backups must still load).
- **Data access only via `src/stores/data.js`** (`add/update/remove/createProject/toggleTask/importContacts/exportJson/importJson`). Persisted in `localStorage` (key `kleinprojekte`).
- **Logic only in `src/lib/`** (pure, tested in `test/`): `planning.js` (agenda, progress, phases, costs), `dates.js`, `vcard.js`, `templates.js`. Components don't compute.
- Forms are declared in `src/lib/forms.js` and rendered by `components/EditSheet.vue`. New field → schema + forms + (if shown) view.
- Dates stored ISO, shown `TT.MM.JJJJ`. Status never by colour alone (symbol + text). Touch targets ≥ 44 px, works at 360 px width, dark mode via `prefers-color-scheme`.
- Contacts ↔ phone: import via Contact Picker API (Android/Chrome) or `.vcf`; export as `.vcf` via share sheet. True two-way sync is impossible for web apps.
- Before commit: `npm test` and `npm run build` green.
