<script setup lang="ts">
import { shortDay } from '#shared/dates'
import type { ReportTask } from '#shared/types'

const props = defineProps<{ item: ReportTask, showDay?: boolean, day?: string }>()
const { openTask } = useTaskActions()

const worklogs = computed(() => props.day ? props.item.worklogs.filter(w => w.date === props.day) : props.item.worklogs)
const activities = computed(() => props.day ? props.item.activities.filter(a => a.day === props.day) : props.item.activities)
const tags = computed(() => activityTags({ ...props.item, worklogs: worklogs.value, activities: activities.value }))
const completed = computed(() => completedIn({ ...props.item, activities: activities.value }))
</script>

<template>
  <li class="py-2" data-testid="report-task">
    <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
      <StatusBadge :status="item.task.status" size="xs" />
      <button type="button" class="min-w-0 text-left text-sm font-bold hover:text-primary hover:underline" @click="openTask(item.task.id)">
        {{ item.task.title || '제목 없음' }}
      </button>
      <span v-for="tag in tags" :key="tag" class="rounded bg-elevated px-1.5 py-px text-(length:--text-small) text-muted">{{ tag }}</span>
      <span v-if="item.task.progress != null && item.task.status !== 'done'" class="font-mono text-(length:--text-small) text-dimmed">{{ item.task.progress }}%</span>
    </div>
    <ul v-if="worklogs.length || (completed && item.task.summary)" class="mt-1 space-y-0.5 pl-1">
      <li v-for="log in worklogs" :key="log.id" class="flex gap-2 text-sm text-toned">
        <span class="mt-2 size-1 shrink-0 rounded-full bg-(--ui-text-dimmed)" />
        <span class="whitespace-pre-wrap">
          <span v-if="showDay" class="me-1 text-xs font-bold text-muted tabular-nums">{{ shortDay(log.date) }}</span>{{ log.content }}
        </span>
      </li>
      <li v-if="completed && item.task.summary" class="flex gap-2 text-sm text-muted">
        <UIcon name="i-lucide-check" class="mt-1 size-3 shrink-0 text-green-500" />
        <span class="whitespace-pre-wrap">{{ item.task.summary }}</span>
      </li>
    </ul>
  </li>
</template>
