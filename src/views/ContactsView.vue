<script setup>
import { computed, ref } from 'vue'
import { useDataStore } from '../stores/data.js'
import { canPickContacts, pickContacts, pickFile, shareOrDownload } from '../lib/device.js'
import { parseVCards, toVCards } from '../lib/vcard.js'
import { FORMS, TITLES } from '../lib/forms.js'
import ContactList from '../components/ContactList.vue'
import EditSheet from '../components/EditSheet.vue'
import { useEditor } from '../components/useEditor.js'

const store = useDataStore()
const { editing, open, save, del, close } = useEditor()
const query = ref('')
const message = ref('')
const contacts = computed(() => {
  const q = query.value.trim().toLowerCase()
  return store.data.contacts
    .filter((c) => !q || [c.name, c.role, c.phone, c.email].some((v) => v.toLowerCase().includes(q)))
    .sort((a, b) => a.name.localeCompare(b.name))
})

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
const exportAll = () => shareOrDownload('kleinprojekte-kontakte.vcf', toVCards(store.data.contacts), 'text/vcard')
</script>

<template>
  <section>
    <h1>Kontakte</h1>
    <div class="toolbar">
      <button v-if="canPickContacts()" class="secondary" @click="fromPhone">📱 Aus Telefon</button>
      <button class="secondary" @click="fromFile">📇 vCard importieren</button>
      <button v-if="store.data.contacts.length" class="secondary" @click="exportAll">⇪ Alle ins Adressbuch</button>
    </div>
    <p v-if="message" class="hint" role="status">{{ message }}</p>
    <input v-if="store.data.contacts.length > 5" v-model="query" type="search" placeholder="Suchen …" aria-label="Kontakte suchen" />
    <p v-if="!contacts.length" class="empty">Keine Kontakte.</p>
    <ContactList :contacts="contacts" @edit="(c) => open('contacts', c)" />
    <button class="fab" aria-label="Kontakt hinzufügen" @click="open('contacts')">＋</button>
    <EditSheet
      v-if="editing"
      :title="TITLES.contacts"
      :fields="FORMS.contacts"
      :value="editing.item ?? editing.defaults"
      :can-delete="!!editing.item"
      @save="save"
      @delete="del"
      @close="close"
    />
  </section>
</template>
