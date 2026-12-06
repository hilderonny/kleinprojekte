<script setup>
import { computed } from 'vue'
import { useDataStore } from '../stores/data.js'
import { agenda } from '../lib/planning.js'
import { formatDate, relative, isoToday } from '../lib/dates.js'
import TaskItem from '../components/TaskItem.vue'
import EditSheet from '../components/EditSheet.vue'
import { useEditor } from '../components/useEditor.js'
import { FORMS, TITLES } from '../lib/forms.js'

const store = useDataStore()
const today = isoToday()
const a = computed(() => agenda(store.data, today))
const { editing, open, save, del, close } = useEditor()
const projectOf = (id) => store.get('projects', id)
const empty = computed(() => !a.value.overdue.length && !a.value.today.length && !a.value.soon.length && !a.value.appointments.length)
</script>

<template>
  <section>
    <h1>Heute <small>{{ formatDate(today, { weekday: true }) }}</small></h1>

    <div v-if="!store.data.projects.length" class="empty">
      <p>Noch keine Projekte vorhanden.</p>
      <RouterLink class="button primary" to="/projekte?neu=1">＋ Erstes Projekt anlegen</RouterLink>
    </div>
    <p v-else-if="empty" class="empty">✔ Nichts Dringendes in den nächsten 7 Tagen.</p>

    <template v-for="[key, label] in [['overdue', '⚠ Überfällig'], ['today', 'Heute fällig'], ['soon', 'Nächste 7 Tage']]" :key="key">
      <template v-if="a[key].length">
        <h2>{{ label }} <small>({{ a[key].length }})</small></h2>
        <ul class="list">
          <TaskItem v-for="t in a[key]" :key="t.id" :task="t" show-project @edit="open('tasks', t)" />
        </ul>
      </template>
    </template>

    <template v-if="a.appointments.length">
      <h2>Termine (30 Tage)</h2>
      <ul class="list">
        <li v-for="ap in a.appointments" :key="ap.id" class="item">
          <RouterLink class="body" :to="`/projekt/${ap.projectId}?tab=termine`">
            <span class="title">{{ ap.title }}</span>
            <span class="meta">
              <span class="chip" :style="{ '--c': projectOf(ap.projectId)?.color }">{{ projectOf(ap.projectId)?.name }}</span>
              <span>🗓 {{ formatDate(ap.date, { weekday: true }) }} {{ ap.time }} ({{ relative(ap.date, today) }})</span>
              <span v-if="ap.place">📍 {{ ap.place }}</span>
            </span>
          </RouterLink>
        </li>
      </ul>
    </template>

    <EditSheet
      v-if="editing"
      :title="TITLES[editing.kind]"
      :fields="FORMS[editing.kind]"
      :value="editing.item ?? editing.defaults"
      :phases="projectOf(editing.item?.projectId)?.phases"
      can-delete
      @save="save"
      @delete="del"
      @close="close"
    />
  </section>
</template>
