<script setup>
import { computed } from 'vue'
import { useDataStore } from '../stores/data.js'
import { formatDate, relative, isoToday } from '../lib/dates.js'

const props = defineProps({ task: Object, showProject: Boolean })
defineEmits(['edit'])
const store = useDataStore()
const today = isoToday()
const project = computed(() => store.get('projects', props.task.projectId))
const overdue = computed(() => !props.task.done && props.task.due && props.task.due < today)
</script>

<template>
  <li class="item task" :class="{ done: task.done }">
    <button
      class="check"
      :aria-label="task.done ? 'Als offen markieren' : 'Als erledigt markieren'"
      :aria-pressed="task.done"
      @click="store.toggleTask(task.id)"
    >
      {{ task.done ? '✔' : '' }}
    </button>
    <button class="body" @click="$emit('edit', task)">
      <span class="title">{{ task.title }}</span>
      <span class="meta">
        <span v-if="showProject && project" class="chip" :style="{ '--c': project.color }">{{ project.name }}</span>
        <span v-if="task.due" :class="{ late: overdue }">
          {{ overdue ? '⚠ überfällig ·' : '📅' }} {{ formatDate(task.due) }} ({{ relative(task.due, today) }})
        </span>
        <span v-if="task.who">👤 {{ task.who }}</span>
      </span>
    </button>
  </li>
</template>
