<script setup lang="ts">
import type { Task } from '#shared/types'
import type { TaskSpan } from '#shared/calendar'
import { diffDays, shortDay } from '#shared/dates'

const props = defineProps<{ items: { item: Task, span: TaskSpan }[], day: string, active: boolean }>()
const emit = defineEmits<{ open: [task: Task], create: [day: string] }>()

const { projectOf } = useProjects()

const order = (a: { item: Task }, b: { item: Task }) =>
  Number(a.item.status === 'done') - Number(b.item.status === 'done') || a.item.sortOrder - b.item.sortOrder

// Tasks on this day: due today, or still between their creation and due day.
const sections = computed(() => {
  const covering = props.items.filter(({ span }) => span.start <= props.day && span.end >= props.day)
  return [
    { key: 'due', label: '마감', icon: 'i-lucide-flag', entries: covering.filter(({ span }) => span.end === props.day).sort(order) },
    { key: 'ongoing', label: '진행 기간', icon: 'i-lucide-arrow-right-left', entries: covering.filter(({ span }) => span.end > props.day).sort(order) }
  ].filter(section => section.entries.length)
})

/** How far through its span the day is (0–100). */
function elapsed(span: TaskSpan) {
  const total = diffDays(span.start, span.end)
  return total ? Math.round(diffDays(span.start, props.day) / total * 100) : 100
}

function remaining(span: TaskSpan) {
  const days = diffDays(props.day, span.end)
  return days === 0 ? 'D-day' : `D-${days}`
}
</script>

<template>
  <div class="mx-auto w-full max-w-3xl px-4 py-4 sm:px-6">
    <div class="mb-4 flex items-center gap-2">
      <UButton icon="i-lucide-plus" label="이 날 마감" color="neutral" variant="outline" size="sm" @click="emit('create', day)" />
      <UButton
        v-if="active"
        icon="i-lucide-calendar-check"
        label="일간 기록"
        color="neutral"
        variant="ghost"
        size="sm"
        :to="`/daily?date=${day}`"
      />
    </div>

    <UEmpty v-if="!sections.length" icon="i-lucide-calendar-x" title="일정 없음" class="py-16" />

    <section v-for="section in sections" :key="section.key" class="mb-6">
      <h3 class="mb-2 flex items-center gap-1.5 text-sm font-extrabold">
        <UIcon :name="section.icon" class="size-4 text-muted" />
        {{ section.label }}
        <span class="text-xs font-normal text-dimmed tabular-nums">{{ section.entries.length }}</span>
      </h3>
      <ul class="space-y-2">
        <li v-for="{ item, span } in section.entries" :key="item.id">
          <button
            type="button"
            class="w-full rounded-lg border border-default px-3 py-2.5 text-start transition-colors hover:bg-elevated/60"
            data-testid="day-task"
            @click="emit('open', item)"
          >
            <div class="flex items-center gap-2">
              <StatusBadge :status="item.status" size="xs" />
              <span class="min-w-0 flex-1 truncate text-sm font-bold" :class="item.status === 'done' && 'text-muted line-through'">
                {{ item.title || '(제목 없음)' }}
              </span>
              <ProjectBadge :project="projectOf(item.projectId)" size="xs" class="max-sm:hidden" />
            </div>
            <p v-if="item.summary" class="mt-1 line-clamp-2 text-xs text-muted">{{ item.summary }}</p>
            <!-- Span track: where this day sits between creation and due -->
            <div class="mt-2 flex items-center gap-2 text-xs text-dimmed tabular-nums">
              <span>{{ shortDay(span.start) }}</span>
              <div class="relative h-1 flex-1 overflow-hidden rounded-full bg-accented">
                <div class="absolute inset-y-0 start-0 rounded-full bg-primary/60" :style="{ width: `${elapsed(span)}%` }" />
              </div>
              <span>{{ shortDay(span.end) }}</span>
              <span v-if="item.status !== 'done'" class="w-12 text-end font-bold" :class="span.end === day ? 'text-warning' : 'text-muted'">{{ remaining(span) }}</span>
              <span v-if="item.progress != null" class="w-10 text-end">{{ item.progress }}%</span>
            </div>
          </button>
        </li>
      </ul>
    </section>
  </div>
</template>
