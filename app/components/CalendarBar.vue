<script setup lang="ts">
import type { Task } from '#shared/types'
import type { TaskSpan } from '#shared/calendar'
import { shortDay } from '#shared/dates'

const props = defineProps<{
  task: Task
  span: TaskSpan
  continuesBefore?: boolean
  continuesAfter?: boolean
  dragging?: boolean
  /** No due marker (undated list) */
  plain?: boolean
}>()

const emit = defineEmits<{ grab: [event: PointerEvent], open: [] }>()

const today = useToday()
const { projectOf } = useProjects()

const project = computed(() => projectOf(props.task.projectId))
const done = computed(() => props.task.status === 'done')
const overdue = computed(() => !props.plain && !done.value && props.span.end < today.value)
</script>

<template>
  <button
    type="button"
    class="flex h-[22px] min-w-0 cursor-grab touch-none items-center gap-1 rounded-md px-1.5 text-start text-xs font-bold transition-[opacity,box-shadow] focus-visible:outline-2 focus-visible:outline-primary active:cursor-grabbing"
    :class="[
      project ? COLOR_CLASSES[project.color].soft : 'bg-elevated text-toned',
      continuesBefore && 'rounded-s-none',
      continuesAfter && 'rounded-e-none',
      done && 'opacity-55',
      overdue && 'ring-1 ring-error/60 ring-inset',
      dragging && 'opacity-90 shadow-lg ring-2 ring-primary'
    ]"
    :title="plain ? task.title : `${task.title} · ${shortDay(span.start)} → ${shortDay(span.end)}`"
    data-testid="calendar-bar"
    @pointerdown="emit('grab', $event)"
    @keydown.enter.prevent="emit('open')"
    @keydown.space.prevent="emit('open')"
  >
    <span class="size-1.5 shrink-0 rounded-full" :class="STATUS_CLASSES[task.status].dot" />
    <span class="min-w-0 flex-1 truncate" :class="done && 'line-through'">{{ task.title || '(제목 없음)' }}</span>
    <UIcon
      v-if="!continuesAfter && !plain"
      :name="overdue ? 'i-lucide-alarm-clock-off' : done ? 'i-lucide-check' : 'i-lucide-flag'"
      class="size-3 shrink-0"
      :class="overdue ? 'text-error' : 'opacity-70'"
    />
  </button>
</template>
