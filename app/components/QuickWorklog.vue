<script setup lang="ts">
import type { Task } from '#shared/types'

const props = defineProps<{ date: string }>()
const { refreshAll } = useTaskActions()
const { projectOf } = useProjects()
const toast = useToast()

const { data: tasks } = useFetch<Task[]>('/api/tasks', {
  key: 'quick-worklog-tasks',
  query: { openOnly: true },
  default: () => []
})

const taskId = ref<string | undefined>()
const content = ref('')
const saving = ref(false)

const items = computed(() => (tasks.value ?? []).map(t => ({
  label: t.title || '(제목 없음)',
  value: t.id,
  suffix: projectOf(t.projectId)?.name
})))

async function submit() {
  if (!taskId.value || !content.value.trim()) return
  saving.value = true
  try {
    await $fetch(`/api/tasks/${taskId.value}/worklogs`, { method: 'POST', body: { content: content.value.trim(), date: props.date } })
    content.value = ''
    await refreshAll()
  } catch (error) {
    toast.add({ title: '기록 실패', description: errorMessage(error), color: 'error' })
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <form class="flex flex-col gap-2 rounded-lg border border-default p-2 sm:flex-row sm:items-start" data-testid="quick-worklog" @submit.prevent="submit">
    <USelectMenu
      v-model="taskId"
      :items="items"
      value-key="value"
      placeholder="작업 선택"
      size="sm"
      class="w-full sm:w-64"
      :search-input="{ placeholder: '작업 검색' }"
    />
    <UTextarea
      v-model="content"
      autoresize
      :rows="1"
      :maxrows="6"
      size="sm"
      placeholder="한 일"
      class="flex-1"
      @keydown.meta.enter.prevent="submit"
      @keydown.ctrl.enter.prevent="submit"
    />
    <UButton type="submit" label="기록" size="sm" :loading="saving" :disabled="!taskId || !content.trim()" />
  </form>
</template>
