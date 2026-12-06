<script setup>
import { useDataStore } from './stores/data.js'
const store = useDataStore()
const NAV = [
  ['/', '☀', 'Heute'],
  ['/projekte', '▦', 'Projekte'],
  ['/kontakte', '☎', 'Kontakte'],
  ['/mehr', '☰', 'Mehr'],
]
</script>

<template>
  <main>
    <p v-if="store.loadError" class="error" role="alert">⚠ Gespeicherte Daten konnten nicht geladen werden: {{ store.loadError }}</p>
    <RouterView :key="$route.path" />
  </main>
  <nav class="bottom" aria-label="Hauptnavigation">
    <RouterLink v-for="[to, icon, label] in NAV" :key="to" :to="to" :class="{ active: to === '/projekte' && $route.path.startsWith('/projekt') }">
      <span aria-hidden="true">{{ icon }}</span>{{ label }}
    </RouterLink>
  </nav>
</template>
