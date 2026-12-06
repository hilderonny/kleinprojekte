<script setup>
// Kontaktliste mit Anruf, E-Mail und Übernahme ins Telefon-Adressbuch.
import { toVCard } from '../lib/vcard.js'
import { shareOrDownload } from '../lib/device.js'

defineProps({ contacts: Array, unlinkable: Boolean })
defineEmits(['edit', 'unlink'])

const fileName = (c) => `${c.name.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'kontakt'}.vcf`
</script>

<template>
  <ul class="list">
    <li v-for="c in contacts" :key="c.id" class="item contact">
      <button class="body" @click="$emit('edit', c)">
        <span class="title">{{ c.name }}</span>
        <span class="meta">
          <span v-if="c.role">{{ c.role }}</span>
          <span v-if="c.phone">📞 {{ c.phone }}</span>
        </span>
      </button>
      <span class="tools">
        <a v-if="c.phone" class="icon" :href="`tel:${c.phone.replace(/\s/g, '')}`" :aria-label="`${c.name} anrufen`">📞</a>
        <a v-if="c.email" class="icon" :href="`mailto:${c.email}`" :aria-label="`E-Mail an ${c.name}`">✉</a>
        <button class="icon" :aria-label="`${c.name} ins Telefon-Adressbuch übernehmen`" title="Ins Adressbuch" @click="shareOrDownload(fileName(c), toVCard(c), 'text/vcard')">
          📇
        </button>
        <button v-if="unlinkable" class="icon" :aria-label="`${c.name} vom Projekt lösen`" title="Vom Projekt lösen" @click="$emit('unlink', c)">✕</button>
      </span>
    </li>
  </ul>
</template>
