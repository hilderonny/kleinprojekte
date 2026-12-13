<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useDataStore } from '../stores/data.js'
import { TEMPLATES } from '../lib/templates.js'
import { cleanName, nameError } from '../lib/names.js'
import { formatTime } from '../lib/lock.js'

const store = useDataStore()
const route = useRoute()
const router = useRouter()
const creating = ref(route.query.neu === '1')
const name = ref('')
const template = ref('leer')
const color = ref('#2f6f4f')
const COLORS = ['#2f6f4f', '#22579a', '#8a3b8f', '#b5541c', '#9a2235', '#5b5b5b']
const message = ref('')
const loading = ref(false)
const nameMsg = computed(() => (name.value ? nameError(cleanName(name.value)) : null))

async function reload() {
  loading.value = true
  try {
    await store.loadList()
    message.value = ''
  } catch (e) {
    message.value = `⚠ ${e.message}`
  }
  loading.value = false
}
onMounted(reload)

async function create() {
  if (nameMsg.value) return
  try {
    const n = await store.createProject(name.value, { color: color.value }, template.value)
    router.push(`/projekt/${encodeURIComponent(n)}`)
  } catch (e) {
    message.value = `⚠ ${e.message}`
  }
}
</script>

<template>
  <section>
    <h1>
      Projekte
      <span class="grow" />
      <button class="icon" aria-label="Liste neu laden" :disabled="loading" @click="reload">↻</button>
    </h1>
    <p v-if="message" class="error" role="alert">{{ message }}</p>
    <div v-if="!store.list.length && !loading" class="empty">
      <p>Noch keine Projekte vorhanden.</p>
      <button v-if="!creating" class="primary" @click="creating = true">＋ Erstes Projekt anlegen</button>
    </div>
    <ul class="list">
      <li v-for="p in store.list" :key="p.name" class="item">
        <RouterLink class="body" :to="`/projekt/${encodeURIComponent(p.name)}`">
          <span class="title">{{ p.name }}</span>
          <span v-if="p.lockedUntil || store.isDirty(p.name)" class="meta">
            <span v-if="p.lockedUntil">🔒 ausgecheckt bis {{ formatTime(p.lockedUntil) }} Uhr</span>
            <span v-if="store.isDirty(p.name)" class="late">● ungespeicherte Änderungen auf diesem Gerät</span>
          </span>
        </RouterLink>
      </li>
    </ul>

    <form v-if="creating" class="card" @submit.prevent="create">
      <h2>Neues Projekt</h2>
      <label>
        <span>Name *</span>
        <input v-model="name" autofocus required :aria-invalid="!!nameMsg" />
      </label>
      <p v-if="nameMsg" class="error" role="alert">⚠ {{ nameMsg }}</p>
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
        <button class="primary" :disabled="!name.trim() || !!nameMsg || !store.online">Anlegen</button>
      </div>
    </form>
    <button v-else-if="store.list.length" class="fab" aria-label="Neues Projekt" @click="creating = true">＋</button>
  </section>
</template>
