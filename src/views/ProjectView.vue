<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useDataStore } from '../stores/data.js'
import { progress, tasksByPhase, costSummary } from '../lib/planning.js'
import { formatDate, formatMoney, relative, isoToday } from '../lib/dates.js'
import { FORMS, TITLES, STATUS_LABEL } from '../lib/forms.js'
import { canPickContacts, pickContacts, pickFile } from '../lib/device.js'
import { parseVCards } from '../lib/vcard.js'
import TaskItem from '../components/TaskItem.vue'
import ContactList from '../components/ContactList.vue'
import EditSheet from '../components/EditSheet.vue'
import { useEditor } from '../components/useEditor.js'

const props = defineProps({ id: String })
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

const project = computed(() => store.get('projects', props.id))
const prog = computed(() => progress(store.data, props.id))
const showDone = ref(false)
const groups = computed(() => (project.value ? tasksByPhase(project.value, store.data.tasks, { showDone: showDone.value }) : []))
const mine = (kind) => store.data[kind].filter((x) => x.projectId === props.id)
const appointments = computed(() => mine('appointments').sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)))
const pastCount = computed(() => appointments.value.filter((a) => a.date < today).length)
const showPast = ref(false)
const costs = computed(() => mine('costs').sort((a, b) => b.date.localeCompare(a.date)))
const sum = computed(() => costSummary(store.data, props.id))
const notes = computed(() => mine('notes').sort((a, b) => b.date.localeCompare(a.date)))
const contacts = computed(() => store.data.contacts.filter((c) => c.projectIds.includes(props.id)).sort((a, b) => a.name.localeCompare(b.name)))
const otherContacts = computed(() => store.data.contacts.filter((c) => !c.projectIds.includes(props.id)).sort((a, b) => a.name.localeCompare(b.name)))
const message = ref('')

function add() {
  const kind = tab.value[2]
  if (kind === 'contacts') return open('contacts', null, { projectIds: [props.id] })
  const defaults = { projectId: props.id }
  if (kind !== 'tasks') defaults.date = today
  open(kind, null, defaults)
}

function deleteEdited() {
  if (editing.value.kind === 'projects') {
    store.remove('projects', props.id)
    close()
    router.replace('/projekte')
  } else delItem()
}

function link(e) {
  const c = store.get('contacts', e.target.value)
  if (c) store.update('contacts', c.id, { projectIds: [...c.projectIds, props.id] })
  e.target.value = ''
}
const unlink = (c) => store.update('contacts', c.id, { projectIds: c.projectIds.filter((p) => p !== props.id) })

async function fromPhone() {
  try {
    const n = store.importContacts(await pickContacts(), props.id)
    message.value = `${n} Kontakt(e) übernommen.`
  } catch {
    message.value = 'Die Kontaktauswahl wurde abgebrochen.'
  }
}
async function fromFile() {
  const text = await pickFile('.vcf,text/vcard')
  if (text) message.value = `${store.importContacts(parseVCards(text), props.id)} Kontakt(e) übernommen.`
}
</script>

<template>
  <section v-if="project">
    <header class="project-head" :style="{ '--c': project.color }">
      <h1><span class="dot" aria-hidden="true" />{{ project.name }}</h1>
      <button class="icon" aria-label="Projekt bearbeiten" @click="open('projects', project)">✎</button>
    </header>
    <p v-if="project.goal" class="goal">{{ project.goal }}</p>
    <p class="meta">
      <span>{{ STATUS_LABEL[project.status] }}</span>
      <span v-if="project.end">🏁 {{ formatDate(project.end) }} ({{ relative(project.end, today) }})</span>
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
        <button v-if="canPickContacts()" class="secondary" @click="fromPhone">📱 Aus Telefon</button>
        <button class="secondary" @click="fromFile">📇 vCard-Datei</button>
        <select v-if="otherContacts.length" aria-label="Vorhandenen Kontakt zuordnen" @change="link">
          <option value="">Vorhandenen zuordnen …</option>
          <option v-for="c in otherContacts" :key="c.id" :value="c.id">{{ c.name }}</option>
        </select>
      </div>
      <p v-if="message" class="hint" role="status">{{ message }}</p>
      <p v-if="!contacts.length" class="empty">Keine Kontakte zugeordnet.</p>
      <ContactList :contacts="contacts" unlinkable @edit="(c) => open('contacts', c)" @unlink="unlink" />
    </template>

    <button class="fab" :aria-label="`${TITLES[tab[2]]} hinzufügen`" @click="add">＋</button>

    <EditSheet
      v-if="editing"
      :title="TITLES[editing.kind]"
      :fields="FORMS[editing.kind]"
      :value="editing.item ?? editing.defaults"
      :phases="project.phases"
      :can-delete="!!editing.item"
      @save="save"
      @delete="deleteEdited"
      @close="close"
    />
  </section>
  <p v-else class="empty">Projekt nicht gefunden. <RouterLink to="/projekte">Zur Übersicht</RouterLink></p>
</template>
