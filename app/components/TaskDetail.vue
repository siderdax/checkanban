<script setup lang="ts">
import type { TaskPatchInput } from '#shared/schemas'
import type { TaskDetail, Worklog } from '#shared/types'

const { t } = useI18n()

const props = defineProps<{ taskId: string }>()
const emit = defineEmits<{ deleted: [] }>()

const { updateTask, deleteTask, refreshAll } = useTaskActions()
const toast = useToast()

const { data: task, status, error } = useFetch<TaskDetail>(() => `/api/tasks/${props.taskId}`, {
  key: `task-${props.taskId}`
})

// Local editable copies — synced from the server when a different task loads.
const title = ref('')
const summary = ref('')
const body = ref('')
const progress = ref<number>(0)
const bodyReady = ref(false)
let lastSavedBody = ''
let lastSavedTitle = ''

watch(() => task.value?.id, async () => {
  if (!task.value) return
  title.value = task.value.title
  lastSavedTitle = task.value.title
  summary.value = task.value.summary
  progress.value = task.value.progress ?? 0
  bodyReady.value = false
  body.value = task.value.body
  // The editor normalises markdown on load; only treat edits after that as changes.
  await nextTick()
  setTimeout(() => {
    lastSavedBody = body.value
    bodyReady.value = true
  }, 300)
}, { immediate: true })

const saving = ref(false)
async function save(patch: TaskPatchInput) {
  if (!task.value) return
  saving.value = true
  try {
    const updated = await updateTask(task.value.id, patch)
    task.value = { ...updated }
  } finally {
    saving.value = false
  }
}

function saveTitle() {
  const next = title.value.trim()
  if (!task.value || next === lastSavedTitle) return
  lastSavedTitle = next
  save({ title: next })
}

watchDebounced(summary, (value) => {
  if (task.value && value !== task.value.summary) save({ summary: value })
}, { debounce: 700 })

watchDebounced(body, (value) => {
  if (!bodyReady.value || !task.value || value === lastSavedBody) return
  lastSavedBody = value
  save({ body: value })
}, { debounce: 900 })

watchDebounced(progress, (value) => {
  if (task.value && value !== (task.value.progress ?? 0)) save({ progress: value })
}, { debounce: 400 })

const statusModel = computed({
  get: () => task.value?.status ?? 'todo',
  set: (value) => {
    save({ status: value }).then(() => {
      if (task.value) progress.value = task.value.progress ?? 0
    })
  }
})

const projectModel = computed({
  get: () => task.value?.projectId ?? null,
  set: value => save({ projectId: value })
})

const dueModel = computed({
  get: () => task.value?.dueDate ?? null,
  set: value => save({ dueDate: value, ...(value ? {} : { dueEndDate: null }) })
})

const dueEndModel = computed({
  get: () => task.value?.dueEndDate ?? null,
  set: value => save({ dueEndDate: value })
})

function clearProgress() {
  save({ progress: null }).then(() => { progress.value = 0 })
}

// Worklogs ---------------------------------------------------------------
async function onWorklogsChanged(worklogs: Worklog[]) {
  if (task.value) task.value = { ...task.value, worklogs }
  await refreshAll()
}

// Actions ----------------------------------------------------------------
const confirmDelete = ref(false)
async function remove() {
  if (!task.value) return
  await deleteTask(task.value.id)
  confirmDelete.value = false
  emit('deleted')
}

async function copyLink() {
  if (!task.value) return
  await navigator.clipboard.writeText(`${window.location.origin}/tasks/${task.value.id}`)
  toast.add({ title: t('task.linkCopied'), icon: 'i-lucide-link', color: 'neutral' })
}

defineExpose({ copyLink, askDelete: () => { confirmDelete.value = true } })
</script>

<template>
  <div v-if="error" class="p-8 text-center text-sm text-muted">{{ $t('task.notFound') }}</div>
  <div v-else-if="!task && status === 'pending'" class="space-y-3 p-2">
    <USkeleton class="h-8 w-2/3" />
    <USkeleton class="h-4 w-1/2" />
    <USkeleton class="h-40 w-full" />
  </div>

  <article v-else-if="task" class="mx-auto w-full max-w-3xl" data-testid="task-detail">
    <textarea
      v-model="title"
      rows="1"
      :placeholder="$t('common.untitled')"
      class="field-sizing-content w-full resize-none bg-transparent text-2xl font-extrabold text-highlighted outline-none placeholder:text-dimmed"
      data-testid="task-title"
      @blur="saveTitle"
      @keydown.enter.prevent="($event.target as HTMLTextAreaElement).blur()"
    />

    <dl class="mt-4 grid grid-cols-[6.5rem_1fr] items-center gap-x-2 gap-y-2 text-sm">
      <dt class="flex items-center gap-1.5 text-muted"><UIcon name="i-lucide-circle-dot" class="size-4" />{{ $t('task.status') }}</dt>
      <dd><StatusPicker v-model="statusModel" /></dd>

      <dt class="flex items-center gap-1.5 text-muted"><UIcon name="i-lucide-folder" class="size-4" />{{ $t('common.projectLabel') }}</dt>
      <dd class="flex items-center gap-2">
        <ProjectPicker v-model="projectModel" />
      </dd>

      <dt class="flex items-center gap-1.5 text-muted"><UIcon name="i-lucide-calendar" class="size-4" />{{ $t('task.dueShort') }}</dt>
      <dd class="flex flex-wrap items-center gap-1">
        <DateField v-model="dueModel" />
        <template v-if="task.dueEndDate">
          <span class="text-dimmed">~</span>
          <DateField v-model="dueEndModel" :placeholder="$t('task.endDate')" />
        </template>
        <DueLabel v-if="task.status !== 'done'" :due="task.dueEndDate ?? task.dueDate" class="ms-1" />
      </dd>

      <dt class="flex items-center gap-1.5 text-muted"><UIcon name="i-lucide-gauge" class="size-4" />{{ $t('task.progress') }}</dt>
      <dd class="flex items-center gap-3">
        <USlider v-model="progress" :step="5" :min="0" :max="100" size="sm" class="max-w-60" :class="task.progress == null ? 'opacity-40' : ''" />
        <span class="w-10 font-mono text-xs tabular-nums" :class="task.progress == null ? 'text-dimmed' : ''">
          {{ task.progress == null ? '—' : `${task.progress}%` }}
        </span>
        <UButton v-if="task.progress != null" icon="i-lucide-x" color="neutral" variant="ghost" size="xs" square :aria-label="$t('task.clearProgress')" @click="clearProgress" />
      </dd>

      <dt class="flex items-center gap-1.5 self-start pt-1.5 text-muted"><UIcon name="i-lucide-list-checks" class="size-4" />{{ $t('task.summary') }}</dt>
      <dd>
        <UTextarea
          v-model="summary"
          autoresize
          :rows="1"
          :maxrows="6"
          variant="ghost"
          :placeholder="$t('common.emptyValue')"
          class="w-full"
          :ui="{ base: 'px-2' }"
          data-testid="task-summary"
        />
      </dd>
    </dl>

    <USeparator class="my-5" />

    <DocEditor v-model="body" />

    <USeparator class="my-5" />

    <WorklogSection :task-id="task.id" :worklogs="task.worklogs" @changed="onWorklogsChanged" />

    <ActivityList :activities="task.activities" class="mt-6" />

    <div class="mt-6 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-default pt-3 text-xs text-dimmed">
      <span>{{ $t('task.created', { date: new Date(task.createdAt).toLocaleString(intlLocale()) }) }}</span>
      <span>{{ $t('task.modified', { time: relativeTime(task.updatedAt) }) }}</span>
      <span v-if="saving" class="text-primary">{{ $t('common.saving') }}</span>
    </div>

    <UModal v-model:open="confirmDelete" :title="$t('task.deleteTitle')" :ui="{ footer: 'justify-end' }">
      <template #body>
        <p class="text-sm">{{ $t('task.deleteBody', { title: task.title || $t('common.untitled') }) }}</p>
      </template>
      <template #footer>
        <UButton :label="$t('common.cancel')" color="neutral" variant="ghost" @click="confirmDelete = false" />
        <UButton :label="$t('common.delete')" color="error" data-testid="confirm-delete" @click="remove" />
      </template>
    </UModal>
  </article>
</template>
