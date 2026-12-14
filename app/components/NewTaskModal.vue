<script setup lang="ts">
import type { TaskStatus } from '#shared/types'

const { t } = useI18n()

const { newTaskOpen, newTaskDefaults, createTask, openTask } = useTaskActions()
const toast = useToast()

const title = ref('')
const status = ref<TaskStatus>('todo')
const projectId = ref<string | null>(null)
const dueDate = ref<string | null>(null)
const saving = ref(false)

watch(newTaskOpen, (open) => {
  if (!open) return
  title.value = ''
  status.value = newTaskDefaults.value.status ?? 'todo'
  projectId.value = newTaskDefaults.value.projectId ?? null
  dueDate.value = newTaskDefaults.value.dueDate ?? null
})

async function submit(openAfter = false) {
  if (saving.value) return
  saving.value = true
  try {
    const task = await createTask({ title: title.value.trim(), status: status.value, projectId: projectId.value, dueDate: dueDate.value })
    newTaskOpen.value = false
    if (openAfter) {
      openTask(task.id)
    } else {
      toast.add({
        title: t('task.added'),
        description: task.title || undefined,
        icon: 'i-lucide-check',
        color: 'success',
        actions: [{ label: t('common.open'), color: 'neutral', variant: 'outline', onClick: () => openTask(task.id) }]
      })
    }
  } catch (error) {
    toast.add({ title: t('task.addFailed'), description: errorMessage(error), color: 'error' })
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <UModal v-model:open="newTaskOpen" :title="$t('task.new')" :ui="{ footer: 'justify-end' }">
    <template #body>
      <form class="space-y-4" @submit.prevent="submit()">
        <UInput
          v-model="title"
          :placeholder="$t('task.titlePlaceholder')"
          size="xl"
          variant="none"
          autofocus
          class="w-full"
          :ui="{ base: 'px-0 text-lg font-bold' }"
          data-testid="new-task-title"
        />
        <StatusPicker v-model="status" />
        <div class="flex flex-wrap items-center gap-2">
          <ProjectPicker v-model="projectId" />
          <DateField v-model="dueDate" :placeholder="$t('task.dueShort')" />
        </div>
      </form>
    </template>
    <template #footer>
      <UButton :label="$t('task.addAndOpen')" color="neutral" variant="ghost" :disabled="saving" @click="submit(true)" />
      <UButton :label="$t('common.add')" :loading="saving" data-testid="new-task-submit" @click="submit()" />
    </template>
  </UModal>
</template>
