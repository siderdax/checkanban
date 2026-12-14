<script setup lang="ts">
import type { Task } from '#shared/types'
import type { PlacedBar, TaskSpan } from '#shared/calendar'
import { layoutBars } from '#shared/calendar'
import { isWeekend } from '#shared/dates'

const SLOT = 26

const props = defineProps<{
  days: string[]
  items: { item: Task, span: TaskSpan, priority?: number }[]
  /** Bar lanes shown before collapsing into "+N"; unlimited when omitted */
  maxLanes?: number
  /** Month being shown: other days are dimmed */
  month?: string
  activeDays: Set<string>
  hoverDay?: string | null
  draggingId?: string | null
}>()

const emit = defineEmits<{
  grab: [event: PointerEvent, task: Task]
  open: [task: Task]
  create: [day: string]
}>()

const today = useToday()

const bars = computed(() => layoutBars(props.items, props.days))
const laneCount = computed(() => bars.value.reduce((max, bar) => Math.max(max, bar.lane + 1), 0))

// With a cap, the last slot is kept for the "+N" button whenever something overflows.
const shownLanes = computed(() => {
  if (props.maxLanes == null || laneCount.value <= props.maxLanes) return laneCount.value
  return props.maxLanes - 1
})
const slots = computed(() => props.maxLanes == null ? Math.max(laneCount.value, 2) : props.maxLanes)
const visibleBars = computed(() => bars.value.filter(bar => bar.lane < shownLanes.value))

function covering(index: number) {
  return bars.value
    .filter(bar => index >= bar.colStart && index < bar.colStart + bar.colSpan)
    .sort((a, b) => a.span.end.localeCompare(b.span.end))
}

const overflow = computed(() => props.days.map((_, index) => {
  const all = covering(index)
  const hidden = all.filter(bar => bar.lane >= shownLanes.value).length
  return hidden ? { hidden, bars: all } : null
}))

const gridStyle = computed(() => ({
  gridTemplateRows: ['auto', ...Array.from({ length: slots.value }, () => `${SLOT}px`), 'minmax(0.5rem, 1fr)'].join(' ')
}))

function barStyle(bar: PlacedBar<Task>) {
  return { gridColumn: `${bar.colStart + 1} / span ${bar.colSpan}`, gridRow: bar.lane + 2 }
}

function inMonth(day: string) {
  return !props.month || day.slice(0, 7) === props.month.slice(0, 7)
}

function dayLabel(day: string) {
  const date = Number(day.slice(8))
  return date === 1 ? `${Number(day.slice(5, 7))}월 1일` : String(date)
}
</script>

<template>
  <div class="grid min-w-0 grid-cols-7 select-none" :style="gridStyle" :data-week="days[0]">
    <!-- Day cells behind everything: double-click to add a task due that day -->
    <div
      v-for="(day, index) in days"
      :key="`cell-${day}`"
      class="group/day row-span-full border-b border-default transition-colors"
      :class="[
        index !== 0 && 'border-s',
        isWeekend(day) && 'bg-elevated/40',
        hoverDay === day && 'bg-primary/10'
      ]"
      :style="{ gridColumn: index + 1 }"
      :data-day="day"
      @dblclick="emit('create', day)"
    />

    <div
      v-for="(day, index) in days"
      :key="`head-${day}`"
      class="group/head row-start-1 flex items-center justify-between gap-1 px-1 pt-1 pb-0.5"
      :style="{ gridColumn: index + 1 }"
    >
      <UButton
        icon="i-lucide-plus"
        color="neutral"
        variant="ghost"
        size="xs"
        square
        class="opacity-0 group-hover/head:opacity-100 focus-visible:opacity-100 max-sm:hidden"
        :aria-label="`${day} 마감 작업 추가`"
        @click="emit('create', day)"
      />
      <NuxtLink
        :to="`/daily?date=${day}`"
        class="ms-auto inline-flex h-6 min-w-6 items-center justify-center gap-1 rounded-full px-1.5 text-xs font-bold tabular-nums transition-colors"
        :class="day === today
          ? 'bg-primary text-inverted'
          : [inMonth(day) ? 'text-default' : 'text-dimmed', 'hover:bg-elevated']"
        :data-testid="`calendar-day-${day}`"
      >
        <span v-if="activeDays.has(day)" class="size-1.5 rounded-full" :class="day === today ? 'bg-inverted' : 'bg-primary'" />
        <span class="sm:hidden">{{ Number(day.slice(8)) }}</span>
        <span class="max-sm:hidden">{{ dayLabel(day) }}</span>
      </NuxtLink>
    </div>

    <CalendarBar
      v-for="bar in visibleBars"
      :key="bar.item.id"
      :task="bar.item"
      :span="bar.span"
      :continues-before="bar.continuesBefore"
      :continues-after="bar.continuesAfter"
      :dragging="bar.item.id === draggingId"
      class="mx-1 self-center"
      :class="[bar.continuesBefore && 'ms-0', bar.continuesAfter && 'me-0']"
      :style="barStyle(bar)"
      @grab="emit('grab', $event, bar.item)"
      @open="emit('open', bar.item)"
    />

    <template v-for="(more, index) in overflow" :key="`more-${index}`">
      <UPopover v-if="more" :content="{ side: 'right', align: 'start' }" :ui="{ content: 'flex w-72 flex-col gap-1 p-2' }">
        <UButton
          color="neutral"
          variant="ghost"
          size="xs"
          :label="`+${more.hidden}`"
          class="mx-1 self-center justify-self-start text-muted"
          :style="{ gridColumn: index + 1, gridRow: slots + 1 }"
        />
        <template #content>
          <p class="px-1 text-xs font-bold text-muted">{{ dayLabel(days[index]!) }}</p>
          <CalendarBar
            v-for="bar in more.bars"
            :key="bar.item.id"
            :task="bar.item"
            :span="bar.span"
            @grab="emit('open', bar.item)"
            @open="emit('open', bar.item)"
          />
        </template>
      </UPopover>
    </template>
  </div>
</template>
