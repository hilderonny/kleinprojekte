<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useDataStore } from '../stores/data.js'
import { progress } from '../lib/planning.js'
import { formatDate } from '../lib/dates.js'
import { STATUS_LABEL } from '../lib/forms.js'
import { TEMPLATES } from '../lib/templates.js'
import { STATUS } from '../lib/schema.js'

const store = useDataStore()
const route = useRoute()
const router = useRouter()
const creating = ref(route.query.neu === '1')
const name = ref('')
const template = ref('leer')
const color = ref('#2f6f4f')
const COLORS = ['#2f6f4f', '#22579a', '#8a3b8f', '#b5541c', '#9a2235', '#5b5b5b']

const projects = computed(() =>
  [...store.data.projects].sort((a, b) => STATUS.indexOf(a.status) - STATUS.indexOf(b.status) || a.name.localeCompare(b.name)),
)

function create() {
  if (!name.value.trim()) return
  const p = store.createProject({ name: name.value.trim(), color: color.value }, template.value)
  router.push(`/projekt/${p.id}`)
}
</script>

<template>
  <section>
    <h1>Projekte</h1>
    <ul class="list">
      <li v-for="p in projects" :key="p.id" class="item project" :class="p.status">
        <RouterLink class="body" :to="`/projekt/${p.id}`" :style="{ '--c': p.color }">
          <span class="title"><span class="dot" aria-hidden="true" />{{ p.name }}</span>
          <span class="meta">
            <span>{{ STATUS_LABEL[p.status] }}</span>
            <span v-if="p.end">🏁 {{ formatDate(p.end) }}</span>
            <span>{{ progress(store.data, p.id).done }}/{{ progress(store.data, p.id).total }} erledigt</span>
          </span>
          <span class="bar" role="progressbar" :aria-valuenow="progress(store.data, p.id).percent" aria-valuemin="0" aria-valuemax="100">
            <span :style="{ width: progress(store.data, p.id).percent + '%' }" />
          </span>
        </RouterLink>
      </li>
    </ul>

    <form v-if="creating" class="card" @submit.prevent="create">
      <h2>Neues Projekt</h2>
      <label><span>Name *</span><input v-model="name" autofocus required /></label>
      <label>
        <span>Vorlage</span>
        <select v-model="template">
          <option v-for="t in TEMPLATES" :key="t.id" :value="t.id">{{ t.name }}</option>
        </select>
      </label>
      <fieldset class="colors">
        <legend>Farbe</legend>
        <label v-for="c in COLORS" :key="c" class="swatch" :style="{ '--c': c }">
          <input type="radio" v-model="color" :value="c" :aria-label="`Farbe ${c}`" />
        </label>
      </fieldset>
      <div class="actions">
        <span class="grow" />
        <button type="button" class="secondary" @click="creating = false">Abbrechen</button>
        <button class="primary">Anlegen</button>
      </div>
    </form>
    <button v-else class="fab" aria-label="Neues Projekt" @click="creating = true">＋</button>
  </section>
</template>
