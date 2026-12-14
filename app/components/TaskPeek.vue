<script setup lang="ts">
const { peekId, closeTask } = useTaskActions()
const detail = ref<{ copyLink: () => void, askDelete: () => void } | null>(null)

const open = computed({
  get: () => Boolean(peekId.value),
  set: (value) => { if (!value) closeTask() }
})

function expand() {
  const id = peekId.value
  closeTask()
  if (id) navigateTo(`/tasks/${id}`)
}
</script>

<template>
  <USlideover
    v-model:open="open"
    side="right"
    :title="$t('task.title')"
    :description="$t('task.detail')"
    :close="{ size: 'sm', 'data-testid': 'peek-close' } as any"
    :ui="{ content: 'sm:max-w-3xl bg-default/73 dark:bg-elevated/76 [--glass-filter:blur(7.8px)_saturate(1.5)]', header: 'min-h-12 py-2 sm:px-4', wrapper: 'sr-only', close: 'static', body: 'content-scale p-5 sm:p-8' }"
  >
    <template #actions>
      <div class="flex flex-1 items-center gap-1">
        <UButton icon="i-lucide-maximize-2" color="neutral" variant="ghost" size="sm" square :aria-label="$t('task.fullscreen')" @click="expand" />
        <UButton icon="i-lucide-link" color="neutral" variant="ghost" size="sm" square :aria-label="$t('task.copyLink')" @click="detail?.copyLink()" />
        <UButton icon="i-lucide-trash-2" color="neutral" variant="ghost" size="sm" square :aria-label="$t('common.delete')" data-testid="peek-delete" @click="detail?.askDelete()" />
      </div>
    </template>
    <template #body>
      <TaskDetail v-if="peekId" :key="peekId" ref="detail" :task-id="peekId" @deleted="closeTask" />
    </template>
  </USlideover>
</template>
