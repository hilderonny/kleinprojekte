// Felddefinitionen für den Bearbeiten-Dialog. Pflichtfelder: required.
import { STATUS } from './schema.js'
import { cleanName, nameError } from './names.js'

export const STATUS_LABEL = { aktiv: '▶ Aktiv', pausiert: '⏸ Pausiert', fertig: '✔ Fertig' }

export const FORMS = {
  project: [
    { key: 'name', label: 'Name', required: true, check: (v) => nameError(cleanName(v)) },
    { key: 'goal', label: 'Ziel', type: 'textarea' },
    { key: 'start', label: 'Beginn', type: 'date' },
    { key: 'end', label: 'Ziel-Termin', type: 'date' },
    { key: 'status', label: 'Status', type: 'select', options: STATUS.map((s) => [s, STATUS_LABEL[s]]) },
    { key: 'budget', label: 'Budget (€)', type: 'money' },
    { key: 'phases', label: 'Phasen (eine pro Zeile)', type: 'lines' },
    { key: 'color', label: 'Farbe', type: 'color' },
  ],
  tasks: [
    { key: 'title', label: 'Aufgabe', required: true },
    { key: 'due', label: 'Fällig am', type: 'date' },
    { key: 'phase', label: 'Phase', type: 'phase' },
    { key: 'who', label: 'Wer' },
    { key: 'note', label: 'Notiz', type: 'textarea' },
  ],
  appointments: [
    { key: 'title', label: 'Termin', required: true },
    { key: 'date', label: 'Datum', type: 'date', required: true },
    { key: 'time', label: 'Uhrzeit', type: 'time' },
    { key: 'place', label: 'Ort' },
    { key: 'note', label: 'Notiz', type: 'textarea' },
  ],
  costs: [
    { key: 'title', label: 'Wofür', required: true },
    { key: 'amount', label: 'Betrag (€)', type: 'money', required: true },
    { key: 'date', label: 'Datum', type: 'date', required: true },
    { key: 'paid', label: 'Bezahlt', type: 'checkbox' },
    { key: 'note', label: 'Notiz', type: 'textarea' },
  ],
  notes: [
    { key: 'date', label: 'Datum', type: 'date', required: true },
    { key: 'text', label: 'Notiz', type: 'textarea', required: true },
  ],
  contacts: [
    { key: 'name', label: 'Name', required: true },
    { key: 'role', label: 'Rolle / Firma' },
    { key: 'phone', label: 'Telefon', type: 'tel' },
    { key: 'email', label: 'E-Mail', type: 'email' },
    { key: 'address', label: 'Adresse' },
    { key: 'note', label: 'Notiz', type: 'textarea' },
  ],
}

export const TITLES = {
  project: 'Projekt',
  tasks: 'Aufgabe',
  appointments: 'Termin',
  costs: 'Ausgabe',
  notes: 'Notiz',
  contacts: 'Kontakt',
}
