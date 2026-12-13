<script setup>
import { useDataStore } from './stores/data.js'
const store = useDataStore()
const NAV = [
  ['/', '▦', 'Projekte'],
  ['/mehr', '☰', 'Mehr'],
]
</script>

<template>
  <main>
    <p v-if="!store.online" class="hint offline" role="status">📡 Offline – angezeigt wird der zuletzt geladene Stand.</p>
    <RouterView :key="$route.path" />
  </main>
  <nav class="bottom" aria-label="Hauptnavigation">
    <RouterLink v-for="[to, icon, label] in NAV" :key="to" :to="to" :class="{ active: to === '/' && $route.path.startsWith('/projekt') }">
      <span aria-hidden="true">{{ icon }}</span>{{ label }}
    </RouterLink>
  </nav>
</template>
