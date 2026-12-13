// Steuert den Bearbeiten-Dialog: öffnen, speichern, löschen (nur wenn ausgecheckt).
import { ref } from 'vue'
import { useDataStore } from '../stores/data.js'

export function useEditor() {
  const store = useDataStore()
  const editing = ref(null) // { kind, item, defaults }

  function open(kind, item = null, defaults = {}) {
    if (store.editable) editing.value = { kind, item, defaults }
  }
  function save(values) {
    const { kind, item, defaults } = editing.value
    if (item) store.update(kind, item.id, values)
    else store.add(kind, { ...defaults, ...values })
    editing.value = null
  }
  function del() {
    const { kind, item } = editing.value
    store.remove(kind, item.id)
    editing.value = null
  }
  return { editing, open, save, del, close: () => (editing.value = null) }
}
