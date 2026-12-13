// Vorlagen beim Anlegen eines Projekts: Phasen und Startaufgaben.
import { emptyProject, newId } from './schema.js'

export const TEMPLATES = [
  { id: 'leer', name: 'Leeres Projekt', phases: [], tasks: [] },
  {
    id: 'umbau',
    name: 'Umbau / Renovierung',
    phases: ['Planung', 'Angebote', 'Ausführung', 'Abschluss'],
    tasks: [
      ['Planung', 'Ziel und Umfang festlegen'],
      ['Planung', 'Budget festlegen'],
      ['Planung', 'Genehmigungen klären'],
      ['Angebote', 'Angebote einholen (mind. 3)'],
      ['Angebote', 'Handwerker beauftragen'],
      ['Ausführung', 'Termine mit Handwerkern abstimmen'],
      ['Ausführung', 'Material bestellen'],
      ['Abschluss', 'Abnahme und Mängel prüfen'],
      ['Abschluss', 'Rechnungen prüfen und bezahlen'],
    ],
  },
  {
    id: 'facharbeit',
    name: 'Facharbeit / Seminararbeit',
    phases: ['Thema', 'Recherche', 'Schreiben', 'Abgabe'],
    tasks: [
      ['Thema', 'Thema und Fragestellung festlegen'],
      ['Thema', 'Gliederung mit Betreuung abstimmen'],
      ['Recherche', 'Quellen sammeln'],
      ['Recherche', 'Quellen auswerten'],
      ['Schreiben', 'Rohfassung schreiben'],
      ['Schreiben', 'Korrektur lesen lassen'],
      ['Abgabe', 'Formalia prüfen (Zitate, Layout)'],
      ['Abgabe', 'Drucken und abgeben'],
    ],
  },
  {
    id: 'studium',
    name: 'Studium',
    phases: ['Organisation', 'Module', 'Abschlussarbeit'],
    tasks: [
      ['Organisation', 'Studienplan erstellen'],
      ['Organisation', 'Semesterbeitrag / Rückmeldung'],
      ['Module', 'Prüfungen anmelden'],
      ['Abschlussarbeit', 'Thema und Betreuung finden'],
      ['Abschlussarbeit', 'Anmeldung der Abschlussarbeit'],
    ],
  },
]

/** Neue Projektdatei aus Vorlage. */
export function projectFromTemplate(templateId = 'leer', info = {}) {
  const tpl = TEMPLATES.find((t) => t.id === templateId) ?? TEMPLATES[0]
  const data = emptyProject({ phases: [...tpl.phases], ...info })
  data.tasks = tpl.tasks.map(([phase, title]) => ({ id: newId(), title, phase, due: null, done: false, doneAt: null, who: '', note: '' }))
  return data
}
