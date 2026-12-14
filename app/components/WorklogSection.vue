<script setup lang="ts">
import type { Worklog } from '#shared/types'

const props = defineProps<{ taskId: string, worklogs: Worklog[] }>()
const emit = defineEmits<{ changed: [worklogs: Worklog[]] }>()

const reportDay = useReportDay()
const toast = useToast()

// Follows the current report day (it moves on at 16:00) until a date is picked
const picked = ref<string | null>(null)
const date = computed<string | null>({
  get: () => picked.value ?? reportDay.value,
  set: value => picked.value = value
})
const content = ref('')
const adding = ref(false)
const editingId = ref<string | null>(null)
const editContent = ref('')

const grouped = computed(() => {
  const map = new Map<string, Worklog[]>()
  for (const log of props.worklogs) {
    if (!map.has(log.date)) map.set(log.date, [])
    map.get(log.date)!.push(log)
  }
  return [...map.entries()]
})

async function add() {
  const text = content.value.trim()
  if (!text || adding.value) return
  adding.value = true
  try {
    const log = await $fetch<Worklog>(`/api/tasks/${props.taskId}/worklogs`, {
      method: 'POST',
      body: { content: text, date: date.value }
    })
    content.value = ''
    emit('changed', [log, ...props.worklogs].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)))
  } catch (error) {
    toast.add({ title: tr('worklog.failed'), description: errorMessage(error), color: 'error' })
  } finally {
    adding.value = false
  }
}

function startEdit(log: Worklog) {
  editingId.value = log.id
  editContent.value = log.content
}

async function saveEdit(log: Worklog) {
  const text = editContent.value.trim()
  editingId.value = null
  if (!text || text === log.content) return
  const updated = await $fetch<Worklog>(`/api/worklogs/${log.id}`, { method: 'PATCH', body: { content: text } })
  emit('changed', props.worklogs.map(w => w.id === log.id ? updated : w))
}

async function remove(log: Worklog) {
  await $fetch(`/api/worklogs/${log.id}`, { method: 'DELETE' })
  emit('changed', props.worklogs.filter(w => w.id !== log.id))
}
</script>

<template>
  <section data-testid="worklogs">
    <h3 class="mb-2 flex items-center gap-1.5 text-sm font-extrabold">
      <UIcon name="i-lucide-notebook-pen" class="size-4 text-muted" />
      {{ $t('worklog.title') }}
      <span class="text-xs font-normal text-dimmed">{{ worklogs.length || '' }}</span>
    </h3>

    <div class="rounded-lg border border-default p-2">
      <UTextarea
        v-model="content"
        autoresize
        :rows="1"
        :maxrows="8"
        variant="none"
        :placeholder="$t('worklog.placeholder')"
        class="w-full"
        data-testid="worklog-input"
        @keydown.meta.enter.prevent="add"
        @keydown.ctrl.enter.prevent="add"
      />
      <div class="flex items-center justify-between gap-2">
        <DateField v-model="date" :clearable="false" size="xs" />
        <UButton :label="$t('common.record')" size="xs" :loading="adding" :disabled="!content.trim()" data-testid="worklog-add" @click="add" />
      </div>
    </div>

    <ol v-if="grouped.length" class="mt-3 space-y-3">
      <li v-for="[day, logs] in grouped" :key="day" class="grid grid-cols-[4.5rem_1fr] gap-2">
        <NuxtLink :to="`/daily?date=${day}`" class="pt-0.5 text-xs font-bold text-muted tabular-nums hover:text-primary">
          {{ dayShort(day) }}
        </NuxtLink>
        <ul class="space-y-1.5">
          <li v-for="log in logs" :key="log.id" class="group relative rounded-md pr-14 text-sm">
            <UTextarea
              v-if="editingId === log.id"
              v-model="editContent"
              autoresize
              :rows="1"
              autofocus
              class="w-full"
              @blur="saveEdit(log)"
              @keydown.meta.enter.prevent="saveEdit(log)"
              @keydown.ctrl.enter.prevent="saveEdit(log)"
              @keydown.esc="editingId = null"
            />
            <p v-else class="whitespace-pre-wrap leading-relaxed" @dblclick="startEdit(log)">{{ log.content }}</p>
            <div v-if="editingId !== log.id" class="absolute right-0 top-0 hidden gap-0.5 group-hover:flex">
              <UButton icon="i-lucide-pencil" color="neutral" variant="ghost" size="xs" square :aria-label="$t('common.edit')" @click="startEdit(log)" />
              <UButton icon="i-lucide-trash-2" color="neutral" variant="ghost" size="xs" square :aria-label="$t('common.delete')" @click="remove(log)" />
            </div>
          </li>
        </ul>
      </li>
    </ol>
  </section>
</template>
