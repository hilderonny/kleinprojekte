<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useDataStore } from '../stores/data.js'
import { progress, tasksByPhase, costSummary } from '../lib/planning.js'
import { formatDate, formatMoney, relative, isoToday } from '../lib/dates.js'
import { remainingText, formatTime } from '../lib/lock.js'
import { FORMS, TITLES, STATUS_LABEL } from '../lib/forms.js'
import { canPickContacts, pickContacts, pickFile, shareOrDownload } from '../lib/device.js'
import { parseVCards, toVCards } from '../lib/vcard.js'
import TaskItem from '../components/TaskItem.vue'
import ContactList from '../components/ContactList.vue'
import EditSheet from '../components/EditSheet.vue'
import { useEditor } from '../components/useEditor.js'

const props = defineProps({ name: String })
const store = useDataStore()
const route = useRoute()
const router = useRouter()
const today = isoToday()
const { editing, open, save, del: delItem, close } = useEditor()

const TABS = [
  ['aufgaben', 'Aufgaben', 'tasks'],
  ['termine', 'Termine', 'appointments'],
  ['kosten', 'Kosten', 'costs'],
  ['notizen', 'Notizen', 'notes'],
  ['kontakte', 'Kontakte', 'contacts'],
]
const tab = computed(() => TABS.find((t) => t[0] === route.query.tab) ?? TABS[0])
const setTab = (t) => router.replace({ query: { tab: t } })

const loading = ref(true)
const busy = ref(false)
const message = ref('')
const confirmUnlock = ref(false)
const cur = store.cur
const d = computed(() => (cur.name === props.name ? cur.data : null))
const info = computed(() => d.value?.project)

onMounted(async () => {
  try {
    await store.open(props.name)
  } catch (e) {
    message.value = `⚠ ${e.message}`
  }
  loading.value = false
})

const prog = computed(() => progress(d.value))
const showDone = ref(false)
const groups = computed(() => tasksByPhase(info.value.phases, d.value.tasks, { showDone: showDone.value }))
const appointments = computed(() => [...d.value.appointments].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)))
const pastCount = computed(() => appointments.value.filter((a) => a.date < today).length)
const showPast = ref(false)
const costs = computed(() => [...d.value.costs].sort((a, b) => b.date.localeCompare(a.date)))
const sum = computed(() => costSummary(d.value))
const notes = computed(() => [...d.value.notes].sort((a, b) => b.date.localeCompare(a.date)))
const contacts = computed(() => [...d.value.contacts].sort((a, b) => a.name.localeCompare(b.name)))

// Lokale Änderungen behalten, wenn der Server inzwischen neuer ist? Abbrechen = behalten (sicherer Standard).
const keepLocal = () =>
  !confirm('Auf dem Server liegt inzwischen ein neuerer Stand.\n\nOK = Server-Stand laden, deine lokalen Änderungen verwerfen.\nAbbrechen = deine lokalen Änderungen behalten.')

async function run(fn, ok = '') {
  busy.value = true
  message.value = ''
  try {
    await fn()
    message.value = ok
  } catch (e) {
    message.value = `⚠ ${e.message}`
  }
  busy.value = false
}
const checkout = () => run(() => store.checkout(keepLocal))
const saveProject = () => run(() => store.save(keepLocal), '✔ Gespeichert. Das Projekt bleibt ausgecheckt.')
const checkin = () => run(() => store.checkin(keepLocal), '✔ Eingecheckt.')
const discard = () => {
  const q = cur.dirty ? 'Bearbeitung beenden und ungespeicherte Änderungen verwerfen?' : 'Bearbeitung beenden, ohne zu speichern?'
  if (confirm(q)) run(() => store.discard())
}
const unlock = () => {
  confirmUnlock.value = false
  run(() => store.unlock(), 'Sperre aufgehoben.')
}

function add() {
  const kind = tab.value[2]
  open(kind, null, kind === 'tasks' || kind === 'contacts' ? {} : { date: today })
}

async function saveEdited(values) {
  if (editing.value.kind !== 'project') return save(values)
  const { name, ...rest } = values
  close()
  store.updateProject(rest)
  if (name.trim() !== cur.name)
    await run(async () => {
      await store.rename(name)
      router.replace({ path: `/projekt/${encodeURIComponent(cur.name)}`, query: route.query })
    }, '✔ Umbenannt.')
}

async function deleteEdited() {
  if (editing.value.kind !== 'project') return delItem()
  close()
  await run(async () => {
    await store.deleteProject()
    router.replace('/')
  })
}

const download = () => shareOrDownload(`${cur.name}.json`, store.exportJson(), 'application/json')
async function upload() {
  const text = await pickFile('.json,application/json')
  if (!text) return
  if (!confirm('Der aktuelle Stand dieses Projekts wird durch die Datei ersetzt. Fortfahren?')) return
  try {
    store.importJson(text)
    message.value = '✔ Eingespielt. Zum Übernehmen auf den Server „Speichern“ antippen.'
  } catch (e) {
    message.value = `⚠ ${e.message}`
  }
}

async function fromPhone() {
  try {
    message.value = `${store.importContacts(await pickContacts())} Kontakt(e) übernommen.`
  } catch {
    message.value = 'Die Kontaktauswahl wurde abgebrochen.'
  }
}
async function fromFile() {
  const text = await pickFile('.vcf,text/vcard')
  if (text) message.value = `${store.importContacts(parseVCards(text))} Kontakt(e) übernommen.`
}
const exportContacts = () => shareOrDownload(`${cur.name}-kontakte.vcf`, toVCards(d.value.contacts), 'text/vcard')
</script>

<template>
  <section v-if="d">
    <header class="project-head" :style="{ '--c': info.color }">
      <h1><span class="dot" aria-hidden="true" />{{ cur.name }}</h1>
      <button v-if="store.editable" class="icon" aria-label="Projekt bearbeiten" @click="open('project', { name: cur.name, ...info })">✎</button>
    </header>

    <!-- Auscheck-Zustand -->
    <div class="card lockbar" :class="{ mine: store.editable }">
      <template v-if="store.editable">
        <p v-if="store.expired" class="late">⚠ Sperre abgelaufen – beim Speichern wird neu ausgecheckt.</p>
        <p v-else>✎ Ausgecheckt · {{ remainingText(cur.checkedOutAt, store.now) }}</p>
        <div class="toolbar">
          <button :class="cur.dirty ? 'primary' : 'secondary'" :disabled="busy" @click="saveProject">
            {{ cur.dirty ? '● Speichern' : 'Speichern' }}<span v-if="cur.dirty" class="sr"> (ungespeicherte Änderungen)</span>
          </button>
          <button class="secondary" :disabled="busy" @click="checkin">⤓ Einchecken</button>
          <button class="secondary" :disabled="busy" @click="discard">Abbrechen</button>
        </div>
      </template>
      <template v-else>
        <p v-if="cur.lockedUntil">🔒 Auf einem anderen Gerät ausgecheckt bis {{ formatTime(cur.lockedUntil) }} Uhr – nur Ansicht.</p>
        <p v-else>👁 Nur Ansicht. Zum Bearbeiten auschecken.</p>
        <p v-if="cur.dirty" class="late">● Ungespeicherte Änderungen auf diesem Gerät. Zum Weiterarbeiten erneut auschecken.</p>
        <div class="toolbar">
          <button v-if="!cur.lockedUntil" class="primary" :disabled="busy || !store.online" @click="checkout">✎ Auschecken &amp; bearbeiten</button>
          <button v-else class="secondary" :disabled="busy || !store.online" @click="confirmUnlock = true">🔓 Sperre aufheben</button>
        </div>
      </template>
      <p v-if="cur.dirty && cur.serverNewer" class="hint">Hinweis: Auf dem Server gibt es inzwischen einen neueren Stand.</p>
      <p v-if="message" class="hint" role="status">{{ message }}</p>
    </div>

    <p v-if="info.goal" class="goal">{{ info.goal }}</p>
    <p class="meta">
      <span>{{ STATUS_LABEL[info.status] }}</span>
      <span v-if="info.end">🏁 {{ formatDate(info.end) }} ({{ relative(info.end, today) }})</span>
      <span>{{ prog.done }}/{{ prog.total }} Aufgaben erledigt</span>
      <span v-if="sum.budget != null" :class="{ late: sum.over }">{{ sum.over ? '⚠' : '€' }} {{ formatMoney(sum.total) }} von {{ formatMoney(sum.budget) }}</span>
    </p>

    <nav class="tabs" role="tablist">
      <button v-for="t in TABS" :key="t[0]" role="tab" :aria-selected="tab[0] === t[0]" @click="setTab(t[0])">{{ t[1] }}</button>
    </nav>

    <!-- Aufgaben -->
    <template v-if="tab[0] === 'aufgaben'">
      <label class="check inline"><input type="checkbox" v-model="showDone" /> Erledigte anzeigen</label>
      <p v-if="!groups.length" class="empty">Keine offenen Aufgaben.</p>
      <template v-for="g in groups" :key="g.name">
        <h2 v-if="g.name || groups.length > 1">{{ g.name || 'Ohne Phase' }}</h2>
        <ul class="list">
          <TaskItem v-for="t in g.tasks" :key="t.id" :task="t" @edit="open('tasks', t)" />
        </ul>
      </template>
    </template>

    <!-- Termine -->
    <template v-if="tab[0] === 'termine'">
      <label v-if="pastCount" class="check inline"><input type="checkbox" v-model="showPast" /> Vergangene anzeigen ({{ pastCount }})</label>
      <p v-if="!appointments.length" class="empty">Keine Termine.</p>
      <ul class="list">
        <li v-for="a in appointments.filter((x) => showPast || x.date >= today)" :key="a.id" class="item" :class="{ done: a.date < today }">
          <button class="body" @click="open('appointments', a)">
            <span class="title">{{ a.title }}</span>
            <span class="meta">
              <span>🗓 {{ formatDate(a.date, { weekday: true }) }} {{ a.time }} ({{ relative(a.date, today) }})</span>
              <span v-if="a.place">📍 {{ a.place }}</span>
            </span>
          </button>
        </li>
      </ul>
    </template>

    <!-- Kosten -->
    <template v-if="tab[0] === 'kosten'">
      <dl class="sums">
        <div><dt>Gesamt</dt><dd>{{ formatMoney(sum.total) }}</dd></div>
        <div><dt>Bezahlt</dt><dd>{{ formatMoney(sum.paid) }}</dd></div>
        <div><dt>Offen</dt><dd>{{ formatMoney(sum.open) }}</dd></div>
        <div v-if="sum.budget != null" :class="{ late: sum.over }">
          <dt>{{ sum.over ? '⚠ Über Budget' : 'Rest-Budget' }}</dt><dd>{{ formatMoney(sum.remaining) }}</dd>
        </div>
      </dl>
      <p v-if="sum.budget == null" class="hint">Tipp: Ein Budget lässt sich über ✎ beim Projekt eintragen.</p>
      <p v-if="!costs.length" class="empty">Noch keine Ausgaben.</p>
      <ul class="list">
        <li v-for="c in costs" :key="c.id" class="item">
          <button class="body row" @click="open('costs', c)">
            <span>
              <span class="title">{{ c.title }}</span>
              <span class="meta"><span>{{ formatDate(c.date) }}</span><span>{{ c.paid ? '✔ bezahlt' : '○ offen' }}</span></span>
            </span>
            <span class="amount">{{ formatMoney(c.amount) }}</span>
          </button>
        </li>
      </ul>
    </template>

    <!-- Notizen -->
    <template v-if="tab[0] === 'notizen'">
      <p v-if="!notes.length" class="empty">Noch keine Notizen.</p>
      <ul class="list">
        <li v-for="n in notes" :key="n.id" class="item">
          <button class="body" @click="open('notes', n)">
            <span class="meta"><span>{{ formatDate(n.date) }}</span></span>
            <span class="note-text">{{ n.text }}</span>
          </button>
        </li>
      </ul>
    </template>

    <!-- Kontakte -->
    <template v-if="tab[0] === 'kontakte'">
      <div class="toolbar">
        <button v-if="store.editable && canPickContacts()" class="secondary" @click="fromPhone">📱 Aus Telefon</button>
        <button v-if="store.editable" class="secondary" @click="fromFile">📇 vCard-Datei</button>
        <button v-if="contacts.length" class="secondary" @click="exportContacts">⇪ Alle ins Adressbuch</button>
      </div>
      <p v-if="!contacts.length" class="empty">Keine Kontakte.</p>
      <ContactList :contacts="contacts" @edit="(c) => open('contacts', c)" />
    </template>

    <div class="card">
      <h2>Projektdatei</h2>
      <div class="toolbar">
        <button class="secondary" @click="download">⇩ JSON herunterladen</button>
        <button v-if="store.editable" class="secondary" @click="upload">⇧ JSON einspielen</button>
      </div>
    </div>

    <button v-if="store.editable" class="fab" :aria-label="`${TITLES[tab[2]]} hinzufügen`" @click="add">＋</button>

    <EditSheet
      v-if="editing"
      :title="TITLES[editing.kind]"
      :fields="FORMS[editing.kind]"
      :value="editing.item ?? editing.defaults"
      :phases="info.phases"
      :can-delete="!!editing.item"
      @save="saveEdited"
      @delete="deleteEdited"
      @close="close"
    />

    <div v-if="confirmUnlock" class="overlay" @click.self="confirmUnlock = false">
      <div class="sheet" role="alertdialog" aria-labelledby="unlock-title">
        <h2 id="unlock-title">Sperre aufheben?</h2>
        <p>Das Projekt ist gerade auf einem anderen Gerät ausgecheckt (bis {{ formatTime(cur.lockedUntil) }} Uhr). Wenn du die Sperre aufhebst:</p>
        <ul class="help">
          <li>kann jedes Gerät das Projekt sofort wieder auschecken und bearbeiten,</li>
          <li>bekommt das andere Gerät davon nichts mit und kann weiter speichern,</li>
          <li>überschreibt dann, wer zuletzt speichert, die Änderungen des anderen.</li>
        </ul>
        <p>Nur aufheben, wenn auf dem anderen Gerät sicher nicht mehr gearbeitet wird (z. B. Einchecken vergessen).</p>
        <div class="actions">
          <span class="grow" />
          <button class="secondary" @click="confirmUnlock = false">Abbrechen</button>
          <button class="danger" @click="unlock">Sperre aufheben</button>
        </div>
      </div>
    </div>
  </section>
  <p v-else-if="loading" class="empty">Wird geladen …</p>
  <div v-else class="empty">
    <p>{{ message || 'Projekt nicht gefunden.' }}</p>
    <RouterLink to="/">Zur Übersicht</RouterLink>
  </div>
</template>
