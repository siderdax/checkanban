<script setup lang="ts">
import { h, resolveComponent } from 'vue'
import type { TableColumn } from '@nuxt/ui'
import { getPaginationRowModel } from '@tanstack/vue-table'
import { STATUS_META, TASK_STATUSES, type Task, type TaskStatus } from '#shared/types'

useHead({ title: '목록 · Checkanban' })

const { projects, projectOf } = useProjects()
const { openTask, openNewTask } = useTaskActions()

const q = ref('')
const statusFilter = ref<TaskStatus | 'open' | 'all'>('open')
const projectFilter = ref<string>('all')
const debouncedQ = refDebounced(q, 250)

const query = computed(() => ({
  q: debouncedQ.value || undefined,
  status: TASK_STATUSES.includes(statusFilter.value as TaskStatus) ? statusFilter.value : undefined,
  openOnly: statusFilter.value === 'open' ? 'true' : undefined,
  projectId: projectFilter.value === 'all' ? undefined : projectFilter.value
}))

const { data, status } = useFetch<Task[]>('/api/tasks', { key: 'tasks-list', query, default: () => [] })

const sorting = ref([{ id: 'updatedAt', desc: true }])
const pagination = ref({ pageIndex: 0, pageSize: 50 })
watch(query, () => { pagination.value.pageIndex = 0 })

const statusItems = [
  { label: '진행 중 전체', value: 'open' },
  { label: '전체', value: 'all' },
  ...TASK_STATUSES.map(s => ({ label: STATUS_META[s].label, value: s }))
]
const projectItems = computed(() => [
  { label: '전체 프로젝트', value: 'all' },
  ...projects.value.map(p => ({ label: p.name, value: p.id })),
  { label: '프로젝트 없음', value: 'none' }
])

const UButton = resolveComponent('UButton')
const StatusBadge = resolveComponent('StatusBadge')
const ProjectBadge = resolveComponent('ProjectBadge')
const ProgressBar = resolveComponent('ProgressBar')
const DueLabel = resolveComponent('DueLabel')

function sortHeader(label: string) {
  return ({ column }: { column: any }) => h(UButton, {
    color: 'neutral',
    variant: 'ghost',
    size: 'xs',
    label,
    class: '-mx-2.5',
    trailingIcon: column.getIsSorted() ? (column.getIsSorted() === 'asc' ? 'i-lucide-arrow-up' : 'i-lucide-arrow-down') : undefined,
    onClick: () => column.toggleSorting(column.getIsSorted() === 'asc')
  })
}

const columns: TableColumn<Task>[] = [
  {
    accessorKey: 'title',
    header: sortHeader('작업'),
    cell: ({ row }) => h('span', { class: ['font-bold', row.original.title ? 'text-highlighted' : 'text-dimmed'] }, row.original.title || '제목 없음'),
    meta: { class: { td: 'max-w-96 whitespace-normal' } }
  },
  {
    accessorKey: 'status',
    header: sortHeader('상태'),
    sortingFn: (a, b) => TASK_STATUSES.indexOf(a.original.status) - TASK_STATUSES.indexOf(b.original.status),
    cell: ({ row }) => h(StatusBadge, { status: row.original.status, size: 'xs' })
  },
  {
    id: 'project',
    accessorFn: row => projectOf(row.projectId)?.name ?? '',
    header: sortHeader('프로젝트'),
    cell: ({ row }) => h(ProjectBadge, { project: projectOf(row.original.projectId), size: 'xs' })
  },
  {
    accessorKey: 'progress',
    header: sortHeader('진행률'),
    cell: ({ row }) => h(ProgressBar, { value: row.original.progress, done: row.original.status === 'done', class: 'w-24' })
  },
  {
    accessorKey: 'dueDate',
    header: sortHeader('마감일'),
    cell: ({ row }) => h(DueLabel, { due: row.original.dueEndDate ?? row.original.dueDate, done: row.original.status === 'done' })
  },
  {
    accessorKey: 'summary',
    header: '수행내역',
    cell: ({ row }) => h('span', { class: 'line-clamp-2 text-xs text-muted' }, row.original.summary),
    meta: { class: { td: 'max-w-80 whitespace-normal' } }
  },
  {
    accessorKey: 'updatedAt',
    header: sortHeader('최종 편집'),
    cell: ({ row }) => h('span', { class: 'text-xs text-muted tabular-nums' }, relativeTime(row.original.updatedAt))
  }
]

const table = useTemplateRef('table')
const total = computed(() => data.value?.length ?? 0)
</script>

<template>
  <UDashboardPanel id="tasks">
    <template #header>
      <UDashboardNavbar title="목록">
        <template #leading>
          <UDashboardSidebarCollapse />
        </template>
        <template #trailing>
          <UBadge :label="String(total)" variant="subtle" color="neutral" />
        </template>
        <template #right>
          <UButton icon="i-lucide-plus" label="새 작업" class="hidden sm:inline-flex" @click="openNewTask()" />
        </template>
      </UDashboardNavbar>
      <UDashboardToolbar>
        <template #left>
          <UInput v-model="q" icon="i-lucide-search" placeholder="검색" size="sm" class="w-40 sm:w-60" data-testid="table-search" />
          <USelect v-model="statusFilter" :items="statusItems" size="sm" class="w-32" />
          <USelectMenu v-model="projectFilter" :items="projectItems" value-key="value" size="sm" class="w-44" />
        </template>
      </UDashboardToolbar>
    </template>

    <template #body>
      <UTable
        ref="table"
        v-model:sorting="sorting"
        v-model:pagination="pagination"
        :data="data"
        :columns="columns"
        :loading="status === 'pending'"
        :pagination-options="{ getPaginationRowModel: getPaginationRowModel() }"
        sticky
        class="shrink-0"
        :ui="{ tr: 'cursor-pointer', td: 'py-2' }"
        data-testid="tasks-table"
        @select="(_e: Event, row: any) => openTask(row.original.id)"
      >
        <template #empty>
          <span class="text-sm text-muted">작업이 없습니다</span>
        </template>
      </UTable>

      <div v-if="total > pagination.pageSize" class="flex justify-end border-t border-default pt-3">
        <UPagination
          :page="(table?.tableApi?.getState().pagination.pageIndex || 0) + 1"
          :items-per-page="pagination.pageSize"
          :total="total"
          @update:page="(p: number) => table?.tableApi?.setPageIndex(p - 1)"
        />
      </div>
    </template>
  </UDashboardPanel>
</template>
