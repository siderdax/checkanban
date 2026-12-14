<script setup lang="ts">
import type { Project, Task } from '#shared/types'

defineProps<{ task: Task, project?: Project | null }>()
const { openTask } = useTaskActions()
</script>

<template>
  <div
    :data-id="task.id"
    role="button"
    tabindex="0"
    class="group rounded-lg border border-default bg-default p-2.5 shadow-xs transition hover:border-accented hover:shadow-sm focus-visible:outline-2 focus-visible:outline-primary"
    data-testid="task-card"
    @click="openTask(task.id)"
    @keydown.enter="openTask(task.id)"
  >
    <div class="flex items-start gap-1.5">
      <p class="line-clamp-3 min-w-0 flex-1 text-(length:--text-mid) font-bold leading-snug" :class="task.title ? 'text-highlighted' : 'text-dimmed'">
        {{ task.title || $t('common.untitled') }}
      </p>
      <UIcon v-if="task.hasBody" name="i-lucide-file-text" class="mt-0.5 size-3 shrink-0 text-dimmed" :title="$t('task.hasDoc')" :aria-label="$t('task.hasDoc')" />
    </div>
    <p v-if="task.summary && task.status !== 'done'" class="mt-1 line-clamp-2 text-(length:--text-small) leading-snug text-muted">
      {{ task.summary }}
    </p>
    <div v-if="project || task.dueDate" class="mt-2 flex flex-wrap items-center gap-1.5">
      <ProjectBadge v-if="project" :project="project" size="xs" />
      <DueLabel :due="task.dueEndDate ?? task.dueDate" :done="task.status === 'done'" />
    </div>
    <ProgressBar v-if="task.progress != null && task.status !== 'done'" :value="task.progress" class="mt-2" />
  </div>
</template>
