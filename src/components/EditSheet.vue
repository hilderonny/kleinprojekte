<script setup>
// Generischer Bearbeiten-Dialog (von unten einblendend).
import { reactive, ref, computed } from 'vue'
import { parseMoney } from '../lib/dates.js'

const props = defineProps({
  title: String,
  fields: Array,
  value: Object,
  phases: { type: Array, default: () => [] },
  canDelete: Boolean,
})
const emit = defineEmits(['save', 'delete', 'close'])

const form = reactive(
  Object.fromEntries(
    props.fields.map((f) => {
      const v = props.value?.[f.key]
      if (f.type === 'lines') return [f.key, (v ?? []).join('\n')]
      if (f.type === 'money') return [f.key, v == null ? '' : String(v).replace('.', ',')]
      if (f.type === 'checkbox') return [f.key, v ?? true]
      return [f.key, v ?? '']
    }),
  ),
)
const error = ref('')
const phaseList = computed(() => props.phases)

function save() {
  const out = {}
  for (const f of props.fields) {
    let v = form[f.key]
    if (f.type === 'lines') v = v.split('\n').map((s) => s.trim()).filter(Boolean)
    else if (f.type === 'money') {
      v = parseMoney(v)
      if (v === null && String(form[f.key]).trim()) return (error.value = `${f.label}: keine gültige Zahl.`)
    } else if (f.type === 'date') v = v || null
    else if (typeof v === 'string') v = v.trim()
    if (f.required && (v === null || v === '')) return (error.value = `Bitte „${f.label}“ ausfüllen.`)
    const err = f.check?.(v)
    if (err) return (error.value = `${f.label}: ${err}`)
    out[f.key] = v
  }
  emit('save', out)
}

function del() {
  if (confirm(`${props.title} wirklich löschen?`)) emit('delete')
}
</script>

<template>
  <div class="overlay" @click.self="emit('close')">
    <form class="sheet" @submit.prevent="save">
      <h2>{{ title }}</h2>
      <label v-for="(f, i) in fields" :key="f.key" :class="{ check: f.type === 'checkbox' }">
        <template v-if="f.type === 'checkbox'">
          <input type="checkbox" v-model="form[f.key]" />
          {{ f.label }}
        </template>
        <template v-else>
          <span>{{ f.label }}<span v-if="f.required" aria-hidden="true"> *</span></span>
          <textarea v-if="f.type === 'textarea'" v-model="form[f.key]" rows="4" />
          <textarea v-else-if="f.type === 'lines'" v-model="form[f.key]" rows="4" />
          <select v-else-if="f.type === 'select'" v-model="form[f.key]">
            <option v-for="[v, l] in f.options" :key="v" :value="v">{{ l }}</option>
          </select>
          <template v-else-if="f.type === 'phase'">
            <input v-model="form[f.key]" list="phase-list" />
            <datalist id="phase-list"><option v-for="p in phaseList" :key="p" :value="p" /></datalist>
          </template>
          <input
            v-else
            v-model="form[f.key]"
            :type="f.type === 'money' ? 'text' : f.type || 'text'"
            :inputmode="f.type === 'money' ? 'decimal' : undefined"
            :autofocus="i === 0"
          />
        </template>
      </label>
      <p v-if="error" class="error" role="alert">⚠ {{ error }}</p>
      <div class="actions">
        <button type="button" v-if="canDelete" class="danger" @click="del">Löschen</button>
        <span class="grow" />
        <button type="button" class="secondary" @click="emit('close')">Abbrechen</button>
        <button type="submit" class="primary">Speichern</button>
      </div>
    </form>
  </div>
</template>
