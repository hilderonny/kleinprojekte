<script setup>
import { ref } from 'vue'
import { useDataStore } from '../stores/data.js'
import { shareOrDownload, pickFile } from '../lib/device.js'
import { formatDate, isoToday } from '../lib/dates.js'

const store = useDataStore()
const message = ref('')

async function exportData() {
  await shareOrDownload(`kleinprojekte-${isoToday()}.json`, store.exportJson(), 'application/json')
  message.value = '✔ Sicherung erstellt.'
}
async function importData() {
  const text = await pickFile('.json,application/json')
  if (!text) return
  if (!confirm('Alle aktuellen Daten werden durch die Sicherung ersetzt. Fortfahren?')) return
  try {
    store.importJson(text)
    message.value = '✔ Sicherung eingespielt.'
  } catch (e) {
    message.value = `⚠ ${e.message}`
  }
}
function resetAll() {
  if (confirm('Wirklich ALLE Daten auf diesem Gerät löschen?') && confirm('Sicher? Das lässt sich nicht rückgängig machen.')) {
    store.reset()
    message.value = 'Alle Daten gelöscht.'
  }
}
</script>

<template>
  <section>
    <h1>Mehr</h1>
    <div class="card">
      <h2>Datensicherung</h2>
      <p>
        Alle Daten liegen nur auf diesem Gerät. Eine Sicherung als Datei schützt vor Verlust und dient zum Umzug auf ein anderes Gerät.
      </p>
      <p class="meta">
        <span>Letzte Sicherung: {{ store.meta.lastExport ? formatDate(store.meta.lastExport) : '⚠ noch nie' }}</span>
      </p>
      <div class="toolbar">
        <button class="primary" @click="exportData">⇩ Sicherung erstellen</button>
        <button class="secondary" @click="importData">⇧ Sicherung einspielen</button>
      </div>
      <p v-if="message" class="hint" role="status">{{ message }}</p>
    </div>
    <div class="card">
      <h2>Kurzanleitung</h2>
      <ul class="help">
        <li><b>Heute</b> zeigt überfällige und bald fällige Aufgaben sowie Termine aller aktiven Projekte.</li>
        <li><b>＋</b> unten rechts legt im aktuellen Bereich etwas Neues an. Antippen eines Eintrags öffnet ihn zum Bearbeiten.</li>
        <li>Der Kreis vor einer Aufgabe hakt sie ab.</li>
        <li>Pausierte und fertige Projekte erscheinen nicht unter „Heute“.</li>
        <li>
          <b>Kontakte</b>: „Aus Telefon“ (nur Android/Chrome) übernimmt Kontakte aus dem Adressbuch, 📇 gibt einen Kontakt ans Adressbuch des Telefons zurück. Eine automatische
          Synchronisation ist für Web-Apps technisch nicht möglich.
        </li>
        <li>Installation: im Browser-Menü „Zum Startbildschirm hinzufügen“ wählen. Danach funktioniert die App auch offline.</li>
      </ul>
    </div>
    <div class="card">
      <h2>Gefahrenbereich</h2>
      <button class="danger" @click="resetAll">Alle Daten löschen</button>
    </div>
  </section>
</template>
