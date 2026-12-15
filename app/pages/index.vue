<script setup lang="ts">
import { VueDraggable } from 'vue-draggable-plus'
import type { DraggableEvent } from 'vue-draggable-plus'
import { addDays } from '#shared/dates'
import { STATUS_META, TASK_STATUSES, type Project, type Task, type TaskStatus } from '#shared/types'

const { t } = useI18n()

useHead({ title: () => `${t('nav.board')} · Chickanban` })

const today = useToday()
const { projects, projectOf, request: projectsRequest } = useProjects()
const { openNewTask, updateTask } = useTaskActions()

const doneWindow = useLocalStorage<'today' | 'week' | 'month'>('board-done-window', 'today')
const groupByProject = useLocalStorage('board-group-project', true)
const collapsedLanes = useLocalStorage<string[]>('board-collapsed-lanes', [])
const projectFilter = ref<string[]>([])
const search = ref('')

const doneSince = computed(() => doneWindow.value === 'today'
  ? today.value
  : addDays(today.value, doneWindow.value === 'week' ? -6 : -29))

const tasksRequest = useFetch<Task[]>('/api/tasks', {
  key: 'board',
  query: { doneSince },
  default: () => []
})
const { data, status } = tasksRequest

const doneOptions = computed(() => [
  { label: t('board.doneToday'), value: 'today' },
  { label: t('board.done7'), value: 'week' },
  { label: t('board.done30'), value: 'month' }
])

const projectItems = computed(() => [
  ...projects.value.map(p => ({ label: p.name, value: p.id, chip: undefined })),
  { label: t('common.noProject'), value: 'none' }
])

// A dropped card stays where it was put until the reload after its save is in: parts of
// that reload (the project list) arrive first and would redraw it from the old tasks
type Move = Partial<Pick<Task, 'status' | 'projectId' | 'sortOrder' | 'completedAt'>>
const moves = shallowRef<Record<string, Move>>({})

const tasks = computed(() => {
  const list = data.value ?? []
  if (!Object.keys(moves.value).length) return list
  return list.map(task => ({ ...task, ...moves.value[task.id] })).sort((a, b) => a.sortOrder - b.sortOrder)
})

const visibleTasks = computed(() => {
  const q = search.value.trim().toLowerCase()
  return tasks.value.filter((task) => {
    if (projectFilter.value.length && !projectFilter.value.includes(task.projectId ?? 'none')) return false
    if (q && !`${task.title} ${task.summary}`.toLowerCase().includes(q)) return false
    return true
  })
})

interface Lane { key: string, project: Project | null, label: string }

const lanes = computed<Lane[]>(() => {
  if (!groupByProject.value) return [{ key: '*', project: null, label: '' }]
  const used = new Set(visibleTasks.value.map(t => t.projectId ?? 'none'))
  const result: Lane[] = projects.value
    .filter(p => used.has(p.id) && (!p.hidden || projectFilter.value.includes(p.id)))
    .map(p => ({ key: p.id, project: p, label: p.name }))
  if (used.has('none')) result.push({ key: 'none', project: null, label: t('common.noProject') })
  return result
})

const hiddenLaneKeys = computed(() => new Set(projects.value.filter(p => p.hidden && !projectFilter.value.includes(p.id)).map(p => p.id)))

function laneKeyOf(task: Task) {
  return groupByProject.value ? (task.projectId ?? 'none') : '*'
}

// Mutable cell lists for drag & drop, rebuilt whenever the data changes.
const cells = ref<Record<string, Task[]>>({})
const dragging = ref(false)

function rebuildCells() {
  const next: Record<string, Task[]> = {}
  for (const lane of lanes.value) {
    for (const s of TASK_STATUSES) next[`${lane.key}|${s}`] = []
  }
  for (const task of visibleTasks.value) {
    if (groupByProject.value && hiddenLaneKeys.value.has(task.projectId ?? '')) continue
    next[`${laneKeyOf(task)}|${task.status}`]?.push(task)
  }
  for (const key of Object.keys(next)) {
    if (key.endsWith('|done')) {
      next[key]!.sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''))
    }
  }
  cells.value = next
}

watch([visibleTasks, lanes], () => { if (!dragging.value) rebuildCells() }, { immediate: true })

// The server renders once and does not flush watchers after that, so the
// cells are rebuilt once the data is in, or the board arrives empty and
// hydrates into a mismatch
onServerPrefetch(async () => {
  await Promise.all([tasksRequest, projectsRequest])
  rebuildCells()
})

const columnCounts = computed(() => {
  const counts = Object.fromEntries(TASK_STATUSES.map(s => [s, 0])) as Record<TaskStatus, number>
  for (const [key, list] of Object.entries(cells.value)) counts[key.split('|')[1] as TaskStatus] += list.length
  return counts
})

function laneCount(lane: Lane) {
  return TASK_STATUSES.reduce((sum, s) => sum + (cells.value[`${lane.key}|${s}`]?.length ?? 0), 0)
}

function toggleLane(key: string) {
  collapsedLanes.value = collapsedLanes.value.includes(key)
    ? collapsedLanes.value.filter(k => k !== key)
    : [...collapsedLanes.value, key]
}

// Lock every cell at its current height while dragging: otherwise lifting a card shrinks its row
// and the cursor ends up over the next project lane.
function lockCellHeights(lock: boolean) {
  for (const el of document.querySelectorAll<HTMLElement>('[data-cell]')) {
    const box = el.parentElement!
    box.style.minHeight = lock ? `${box.getBoundingClientRect().height}px` : ''
  }
}

// Fallback-mode drag is a mouse drag, which the browser also treats as a text selection.
function suppressSelection(on: boolean) {
  document.body.classList.toggle('select-none', on)
  window.getSelection()?.removeAllRanges()
}

function onDragStart() {
  dragging.value = true
  suppressSelection(true)
  lockCellHeights(true)
}

async function onDragEnd(event: DraggableEvent) {
  lockCellHeights(false)
  suppressSelection(false)
  const id = (event.item as HTMLElement).querySelector<HTMLElement>('[data-id]')?.dataset.id
    ?? (event.item as HTMLElement).dataset.id
  const target = (event.to as HTMLElement).dataset
  await nextTick()
  dragging.value = false
  if (!id || !target.cell) return
  const [laneKey, toStatus] = target.cell.split('|') as [string, TaskStatus]
  const list = cells.value[target.cell] ?? []
  const index = list.findIndex(t => t.id === id)
  const task = list[index]
  if (!task) return rebuildCells()

  const prev = list[index - 1]?.sortOrder
  const next = list[index + 1]?.sortOrder
  const sortOrder = prev == null && next == null ? 0
    : prev == null ? next! - 1024
      : next == null ? prev + 1024
        : (prev + next) / 2

  const patch: Omit<Move, 'completedAt'> = { sortOrder }
  if (task.status !== toStatus) patch.status = toStatus
  if (groupByProject.value && laneKey !== (task.projectId ?? 'none')) patch.projectId = laneKey === 'none' ? null : laneKey
  if (!patch.status && !('projectId' in patch) && event.oldIndex === event.newIndex && event.from === event.to) return

  const move: Move = { ...patch }
  if (patch.status) move.completedAt = toStatus === 'done' ? new Date().toISOString() : null
  moves.value = { ...moves.value, [task.id]: move }
  try {
    await updateTask(task.id, patch)
  } catch {
    // updateTask has told; letting go of the move below puts the card back
  } finally {
    // unless the same card has been moved again meanwhile
    if (moves.value[task.id] === move) {
      const { [task.id]: _, ...rest } = moves.value
      moves.value = rest
    }
  }
}

function addIn(laneKey: string, s: TaskStatus) {
  openNewTask({ status: s, projectId: laneKey === '*' || laneKey === 'none' ? null : laneKey })
}
</script>

<template>
  <UDashboardPanel id="board" :ui="{ body: 'content-scale p-0 sm:p-0' }">
    <template #header>
      <UDashboardNavbar :title="$t('nav.board')">
        <template #leading>
          <UDashboardSidebarCollapse />
        </template>
        <template #right>
          <UButton icon="i-lucide-plus" :label="$t('common.newTask')" class="hidden sm:inline-flex" @click="openNewTask()" />
          <UButton icon="i-lucide-plus" class="sm:hidden" square :aria-label="$t('common.newTask')" @click="openNewTask()" />
        </template>
      </UDashboardNavbar>
      <UDashboardToolbar>
        <template #left>
          <UInput v-model="search" icon="i-lucide-search" :placeholder="$t('common.filter')" size="sm" class="w-28 sm:w-48" data-testid="board-search" />
          <USelectMenu
            v-model="projectFilter"
            :items="projectItems"
            value-key="value"
            multiple
            :placeholder="$t('common.allProjects')"
            size="sm"
            class="w-32 sm:w-52"
          />
        </template>
        <template #right>
          <USelect v-model="doneWindow" :items="doneOptions" size="sm" class="hidden w-28 sm:flex" />
          <USwitch v-model="groupByProject" size="sm" :label="undefined" :aria-label="$t('board.byProject')" class="sm:hidden" />
          <USwitch v-model="groupByProject" :label="$t('board.byProject')" size="sm" class="hidden sm:flex" />
        </template>
      </UDashboardToolbar>
    </template>

    <template #body>
      <div class="h-full overflow-auto">
        <div class="grid w-full grid-cols-1 gap-x-3 px-4 pb-22 max-wide:gap-y-2 sm:px-6 wide:min-w-[74rem] wide:snap-x wide:grid-cols-5">
          <!-- column headers (below `wide` each cell has its own) -->
          <div
            v-for="s in TASK_STATUSES"
            :key="s"
            class="sticky top-0 z-10 hidden items-center gap-2 bg-default/95 py-3 backdrop-blur wide:flex"
          >
            <StatusBadge :status="s" />
            <span class="text-xs font-bold text-muted tabular-nums">{{ columnCounts[s] }}</span>
            <UButton
              icon="i-lucide-plus"
              color="neutral"
              variant="ghost"
              size="xs"
              square
              class="ms-auto"
              :aria-label="$t('board.addTo', { status: statusLabel(s) })"
              @click="addIn('*', s)"
            />
          </div>

          <template v-for="lane in lanes" :key="lane.key">
            <button
              v-if="groupByProject"
              type="button"
              class="col-span-full mt-2 flex items-center gap-2 border-t border-default py-2 text-left"
              @click="toggleLane(lane.key)"
            >
              <UIcon :name="collapsedLanes.includes(lane.key) ? 'i-lucide-chevron-right' : 'i-lucide-chevron-down'" class="size-4 text-muted" />
              <ProjectBadge v-if="lane.project" :project="lane.project" />
              <span v-else class="text-xs font-bold text-muted">{{ lane.label }}</span>
              <span class="text-xs text-dimmed tabular-nums">{{ laneCount(lane) }}</span>
            </button>

            <template v-if="!collapsedLanes.includes(lane.key) || !groupByProject">
              <div
                v-for="s in TASK_STATUSES"
                :key="`${lane.key}|${s}`"
                class="flex flex-col rounded-lg"
                :class="STATUS_CLASSES[s].column"
              >
                <div class="flex items-center gap-2 px-2 pt-2 wide:hidden">
                  <StatusBadge :status="s" />
                  <span class="text-xs font-bold text-muted tabular-nums">{{ cells[`${lane.key}|${s}`]?.length ?? 0 }}</span>
                  <UButton
                    icon="i-lucide-plus"
                    color="neutral"
                    variant="ghost"
                    size="xs"
                    square
                    class="ms-auto"
                    :aria-label="$t('board.addTo', { status: statusLabel(s) })"
                    @click="addIn(lane.key, s)"
                  />
                </div>
                <VueDraggable
                  v-model="cells[`${lane.key}|${s}`]!"
                  group="tasks"
                  :data-cell="`${lane.key}|${s}`"
                  :animation="150"
                  :delay="150"
                  :delay-on-touch-only="true"
                  :force-fallback="true"
                  :fallback-tolerance="4"
                  ghost-class="card-ghost"
                  chosen-class="card-chosen"
                  :empty-insert-threshold="24"
                  class="flex min-h-10 flex-1 select-none wide:min-h-15 flex-col gap-1.5 p-1.5"
                  :data-testid="`cell-${s}`"
                  @start="onDragStart"
                  @end="onDragEnd"
                >
                  <div v-for="task in cells[`${lane.key}|${s}`]" :key="task.id" :data-id="task.id">
                    <TaskCard :task="task" :project="groupByProject ? null : projectOf(task.projectId)" />
                  </div>
                </VueDraggable>
              </div>
            </template>
          </template>
        </div>

        <UEmpty
          v-if="status === 'success' && !visibleTasks.length"
          icon="i-lucide-square-kanban"
          :title="$t('common.noTasks')"
          :actions="[{ label: t('common.newTask'), icon: 'i-lucide-plus', onClick: () => openNewTask() }]"
          class="py-16"
        />
      </div>
    </template>
  </UDashboardPanel>
</template>
