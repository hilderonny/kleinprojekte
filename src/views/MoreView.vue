<script setup>
import { ref } from 'vue'
import { useDataStore, LEGACY_KEY } from '../stores/data.js'
import { pickFile } from '../lib/device.js'

const store = useDataStore()
const message = ref('')
const legacy = ref(globalThis.localStorage?.getItem(LEGACY_KEY))

async function importText(text) {
  try {
    const { created, droppedContacts } = await store.importLegacy(text)
    message.value = `✔ ${created.length} Projekt(e) übertragen: ${created.join(', ') || '–'}.`
    if (droppedContacts) message.value += ` ${droppedContacts} Kontakt(e) ohne Projekt wurden nicht übernommen.`
    return true
  } catch (e) {
    message.value = `⚠ ${e.message}`
    return false
  }
}
async function fromFile() {
  const text = await pickFile('.json,application/json')
  if (text) await importText(text)
}
async function fromDevice() {
  if (await importText(legacy.value)) {
    localStorage.setItem(`${LEGACY_KEY}-v1-uebertragen`, legacy.value)
    localStorage.removeItem(LEGACY_KEY)
    legacy.value = null
  }
}
</script>

<template>
  <section>
    <h1>Mehr</h1>
    <div class="card">
      <h2>Kurzanleitung</h2>
      <ul class="help">
        <li>Projekte liegen auf dem Server – jedes Projekt als eigene Datei. Alle verbundenen Geräte sehen dieselben Projekte.</li>
        <li>
          <b>Auschecken</b> sperrt ein Projekt für andere Geräte, damit nur auf einem Gerät gleichzeitig bearbeitet wird. Die Sperre gilt 30 Minuten und
          verlängert sich bei jedem <b>Speichern</b>. <b>Einchecken</b> speichert und gibt das Projekt wieder frei.
        </li>
        <li>Ein farbiger Speichern-Knopf mit ● zeigt ungespeicherte Änderungen. Sie bleiben auch offline auf dem Gerät erhalten.</li>
        <li>Ohne Verbindung lässt sich ein ausgechecktes Projekt weiter bearbeiten; gespeichert wird, sobald wieder Verbindung besteht.</li>
        <li>„Sperre aufheben“ nur nutzen, wenn auf dem anderen Gerät sicher nicht mehr gearbeitet wird.</li>
        <li>Die Projektdatei lässt sich als JSON herunterladen und später wieder einspielen (z. B. um einen älteren Stand wiederherzustellen).</li>
        <li>
          <b>Kontakte</b>: „Aus Telefon“ (nur Android/Chrome) übernimmt Kontakte aus dem Adressbuch, 📇 gibt einen Kontakt ans Adressbuch zurück.
        </li>
        <li>Installation: im Browser-Menü „Zum Startbildschirm hinzufügen“ wählen.</li>
      </ul>
    </div>
    <div class="card">
      <h2>Daten der alten Version übernehmen</h2>
      <p>Überträgt eine Gesamtsicherung der früheren App-Version als einzelne Projekte auf den Server.</p>
      <div class="toolbar">
        <button v-if="legacy" class="primary" :disabled="!store.online" @click="fromDevice">⇧ Daten dieses Geräts übertragen</button>
        <button class="secondary" :disabled="!store.online" @click="fromFile">⇧ Sicherungsdatei übertragen</button>
      </div>
      <p v-if="message" class="hint" role="status">{{ message }}</p>
    </div>
  </section>
</template>
