<script setup lang="ts">
import type { TaskPatchInput } from '#shared/schemas'
import type { CalendarData, Task } from '#shared/types'
import { addMonths, monthWeeks, taskSpan, weekDays } from '#shared/calendar'
import { addDays, isDayKey, longDay } from '#shared/dates'

useHead({ title: '캘린더 · Checkanban' })

type View = 'day' | 'week' | 'month'
const VIEWS: { label: string, value: View }[] = [
  { label: '일', value: 'day' },
  { label: '주', value: 'week' },
  { label: '월', value: 'month' }
]

const route = useRoute()
const router = useRouter()
const today = useToday()
const timezone = useTimezone()
const { projects } = useProjects()
const { openTask, openNewTask, updateTask } = useTaskActions()

const view = computed<View>(() => VIEWS.some(v => v.value === route.query.view) ? route.query.view as View : 'month')
const anchor = computed(() => isDayKey(route.query.date) ? route.query.date : today.value)

function go(query: { view?: View, date?: string }) {
  router.replace({ query: { ...route.query, ...query } })
}

function step(direction: 1 | -1) {
  const date = view.value === 'day'
    ? addDays(anchor.value, direction)
    : view.value === 'week' ? addDays(anchor.value, 7 * direction) : addMonths(anchor.value, direction)
  go({ date })
}

const weeks = computed(() => view.value === 'week' ? [weekDays(anchor.value)] : monthWeeks(anchor.value))
const range = computed(() => view.value === 'day'
  ? { start: anchor.value, end: anchor.value }
  : { start: weeks.value[0]![0]!, end: weeks.value.at(-1)!.at(-1)! })

const title = computed(() => {
  const [year, month] = anchor.value.split('-').map(Number)
  if (view.value === 'day') return longDay(anchor.value)
  if (view.value === 'month') return `${year}년 ${month}월`
  const [first, last] = [weeks.value[0]![0]!, weeks.value[0]![6]!]
  const label = (day: string) => `${Number(day.slice(5, 7))}월 ${Number(day.slice(8))}일`
  return `${label(first)} – ${first.slice(5, 7) === last.slice(5, 7) ? `${Number(last.slice(8))}일` : label(last)}`
})

const { data } = useFetch<CalendarData>('/api/calendar', {
  key: 'calendar',
  query: range,
  default: () => ({ start: '', end: '', tasks: [], undated: [], activeDays: [] })
})

// Filters
const projectFilter = ref<string[]>([])
const showDone = useLocalStorage('calendar-show-done', false)
const showRail = useLocalStorage('calendar-rail', true)

const projectItems = computed(() => [
  ...projects.value.map(p => ({ label: p.name, value: p.id })),
  { label: '프로젝트 없음', value: 'none' }
])
const hiddenProjects = computed(() => new Set(projects.value.filter(p => p.hidden).map(p => p.id)))

function visible(task: Task) {
  const key = task.projectId ?? 'none'
  if (projectFilter.value.length) return projectFilter.value.includes(key)
  return !hiddenProjects.value.has(key)
}

// Optimistic patches from drops, dropped once fresh data arrives.
const overrides = ref<Record<string, TaskPatchInput>>({})
watch(data, () => { overrides.value = {} })

const drag = useCalendarDrag(onDrop, task => openTask(task.id))

async function onDrop(task: Task, patch: TaskPatchInput) {
  overrides.value = { ...overrides.value, [task.id]: patch }
  try {
    await updateTask(task.id, patch)
  } catch {
    const { [task.id]: _, ...rest } = overrides.value
    overrides.value = rest
  }
}

function withPatch(task: Task): Task {
  const patch = drag.state.task?.id === task.id && drag.patch.value ? drag.patch.value : overrides.value[task.id]
  return patch ? { ...task, ...patch } as Task : task
}

const undated = computed(() => data.value.undated.filter(task => visible(task) && !overrides.value[task.id]?.dueDate))

const items = computed(() => {
  const tasks = [...data.value.tasks, ...data.value.undated]
    .filter(task => visible(task) && (showDone.value || task.status !== 'done'))
    .map(withPatch)
  return tasks.flatMap((task) => {
    const span = taskSpan(task, timezone)
    return span ? [{ item: task, span, priority: task.status === 'done' ? 1 : 0 }] : []
  })
})

const activeDays = computed(() => new Set(data.value.activeDays))

function create(day: string) {
  openNewTask({ dueDate: day })
}

defineShortcuts({
  arrowleft: () => step(-1),
  arrowright: () => step(1),
  t: () => go({ date: today.value }),
  d: () => go({ view: 'day' }),
  w: () => go({ view: 'week' }),
  m: () => go({ view: 'month' })
})
</script>

<template>
  <UDashboardPanel id="calendar" :ui="{ body: 'p-0 sm:p-0 gap-0 sm:gap-0' }">
    <template #header>
      <UDashboardNavbar title="캘린더">
        <template #leading>
          <UDashboardSidebarCollapse />
        </template>
        <template #right>
          <UButton icon="i-lucide-plus" label="새 작업" class="hidden sm:inline-flex" @click="openNewTask()" />
          <UButton icon="i-lucide-plus" class="sm:hidden" square aria-label="새 작업" @click="openNewTask()" />
        </template>
      </UDashboardNavbar>
      <UDashboardToolbar>
        <template #left>
          <div class="flex items-center gap-1">
            <UTooltip text="이전" :kbds="['arrowleft']">
              <UButton icon="i-lucide-chevron-left" color="neutral" variant="ghost" size="sm" square aria-label="이전" @click="step(-1)" />
            </UTooltip>
            <UTooltip text="오늘" :kbds="['t']">
              <UButton label="오늘" color="neutral" variant="outline" size="sm" @click="go({ date: today })" />
            </UTooltip>
            <UTooltip text="다음" :kbds="['arrowright']">
              <UButton icon="i-lucide-chevron-right" color="neutral" variant="ghost" size="sm" square aria-label="다음" @click="step(1)" />
            </UTooltip>
          </div>
          <h2 class="ms-1 truncate text-base font-extrabold tabular-nums" data-testid="calendar-title">{{ title }}</h2>
        </template>
        <template #right>
          <USelectMenu
            v-model="projectFilter"
            :items="projectItems"
            value-key="value"
            multiple
            placeholder="전체 프로젝트"
            size="sm"
            class="hidden w-44 md:flex"
          />
          <USwitch v-model="showDone" label="완료" size="sm" class="hidden sm:flex" />
          <UTabs
            :items="VIEWS.map(v => ({ label: v.label, value: v.value }))"
            :model-value="view"
            :content="false"
            color="neutral"
            size="xs"
            class="w-32"
            @update:model-value="value => go({ view: value as View })"
          />
          <UTooltip text="마감일 없음">
            <UButton
              icon="i-lucide-panel-right"
              color="neutral"
              :variant="showRail ? 'soft' : 'ghost'"
              size="sm"
              square
              class="hidden lg:inline-flex"
              :class="view === 'day' && 'lg:hidden'"
              aria-label="마감일 없는 작업"
              @click="showRail = !showRail"
            />
          </UTooltip>
        </template>
      </UDashboardToolbar>
    </template>

    <template #body>
      <div class="flex min-h-0 flex-1">
        <div class="flex min-h-0 min-w-0 flex-1 flex-col overflow-auto">
          <CalendarDay
            v-if="view === 'day'"
            :items="items"
            :day="anchor"
            :active="activeDays.has(anchor)"
            @open="task => openTask(task.id)"
            @create="create"
          />
          <template v-else>
            <div class="sticky top-0 z-10 grid grid-cols-7 border-b border-default bg-default/95 backdrop-blur">
              <span
                v-for="(label, index) in ['월', '화', '수', '목', '금', '토', '일']"
                :key="label"
                class="py-1.5 text-center text-xs font-bold"
                :class="index >= 5 ? 'text-dimmed' : 'text-muted'"
              >{{ label }}</span>
            </div>
            <div class="flex flex-1 flex-col" :class="view === 'month' ? 'min-h-[38rem]' : ''" data-testid="calendar-grid">
              <CalendarWeek
                v-for="days in weeks"
                :key="days[0]"
                :days="days"
                :items="items"
                :max-lanes="view === 'month' ? 4 : undefined"
                :month="view === 'month' ? anchor : undefined"
                :active-days="activeDays"
                :hover-day="drag.state.task ? drag.state.hover : null"
                :dragging-id="drag.state.task?.id"
                class="min-h-min flex-1"
                @grab="(event, task) => drag.start(event, task, 'move')"
                @open="task => openTask(task.id)"
                @create="create"
              />
            </div>
          </template>
        </div>

        <aside v-if="showRail && view !== 'day'" class="hidden w-64 shrink-0 flex-col border-s border-default lg:flex" data-testid="calendar-undated">
          <div class="flex items-center gap-2 border-b border-default px-3 py-2">
            <UIcon name="i-lucide-calendar-off" class="size-4 text-muted" />
            <span class="text-sm font-bold">마감일 없음</span>
            <span class="text-xs text-dimmed tabular-nums">{{ undated.length }}</span>
          </div>
          <div class="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto p-2">
            <p v-if="!undated.length" class="px-1 py-4 text-center text-xs text-dimmed">없음</p>
            <CalendarBar
              v-for="task in undated"
              :key="task.id"
              :task="task"
              :span="{ start: today, end: today }"
              :dragging="drag.state.task?.id === task.id"
              plain
              class="h-auto! py-1"
              @grab="drag.start($event, task, 'schedule')"
              @open="openTask(task.id)"
            />
          </div>
        </aside>
      </div>

      <!-- Floating label while scheduling an undated task -->
      <div
        v-if="drag.state.task && drag.state.kind === 'schedule'"
        class="pointer-events-none fixed z-50 max-w-60 -translate-x-1/2 -translate-y-full truncate rounded-md bg-inverted px-2 py-1 text-xs font-bold text-inverted shadow-lg"
        :style="{ left: `${drag.state.x}px`, top: `${drag.state.y - 8}px` }"
      >
        {{ drag.state.task.title }}<template v-if="drag.state.hover"> → {{ Number(drag.state.hover.slice(5, 7)) }}/{{ Number(drag.state.hover.slice(8)) }}</template>
      </div>
    </template>
  </UDashboardPanel>
</template>
