# Architektur

- `src/lib/schema.js` – Datenformat (Zod), `SAVE_VERSION`, Migrationen, `loadSave` (auch für Importe).
- `src/stores/data.js` – Pinia-Store, einzige Schreibstelle, Persistenz in `localStorage`.
- `src/lib/planning.js` – Heute-Ansicht (`agenda`), Fortschritt, Gruppierung nach Phasen, Kostenübersicht.
- `src/lib/vcard.js` / `src/lib/device.js` – Kontakte ↔ Telefon (vCard, Contact Picker, Teilen-Menü).
- `src/lib/forms.js` + `components/EditSheet.vue` – deklarative Formulare.
- `src/views/` – Heute, Projekte, Projekt (Tabs), Kontakte, Mehr.

## Datenmodell
| Tabelle | Felder |
|---|---|
| projects | name, goal, start, end, status (aktiv/pausiert/fertig), color, budget, phases[] |
| tasks | projectId, title, due, done, doneAt, who, phase, note |
| appointments | projectId, title, date, time, place, note |
| notes | projectId, date, text |
| costs | projectId, title, amount, date, paid, note |
| contacts | name, role, phone, email, address, note, projectIds[] |

Löschen eines Projekts löscht dessen Aufgaben, Termine, Notizen und Kosten; Kontakte bleiben erhalten und werden nur gelöst.

## Annahmen
1. Kontakte sind projektübergreifend (derselbe Handwerker in mehreren Projekten).
2. Pausierte/fertige Projekte erscheinen nicht unter „Heute“.
3. Echte Zwei-Wege-Synchronisation mit dem Telefon-Adressbuch ist für Web-Apps nicht möglich; Import (Contact Picker/vCard) und Export (vCard) ersetzen sie.
4. `localStorage` reicht für die Datenmenge (keine Anhänge); Schutz vor Datenverlust per Sicherungsdatei, Hinweis auf letzte Sicherung unter „Mehr“.
