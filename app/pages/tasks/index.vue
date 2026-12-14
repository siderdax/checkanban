<script setup lang="ts">
import { h, resolveComponent } from 'vue'
import type { TableColumn } from '@nuxt/ui'
import { getPaginationRowModel } from '@tanstack/vue-table'
import { STATUS_META, TASK_STATUSES, type Task, type TaskStatus } from '#shared/types'

const { t } = useI18n()

useHead({ title: () => `${t('nav.list')} · Chickanban` })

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

const statusItems = computed(() => [
  { label: t('list.openAll'), value: 'open' },
  { label: t('common.all'), value: 'all' },
  ...TASK_STATUSES.map(s => ({ label: statusLabel(s), value: s }))
])
const projectItems = computed(() => [
  { label: t('common.allProjects'), value: 'all' },
  ...projects.value.map(p => ({ label: p.name, value: p.id })),
  { label: t('common.noProject'), value: 'none' }
])

const UButton = resolveComponent('UButton')
const StatusBadge = resolveComponent('StatusBadge')
const ProjectBadge = resolveComponent('ProjectBadge')
const ProgressBar = resolveComponent('ProgressBar')
const DueLabel = resolveComponent('DueLabel')
const UIcon = resolveComponent('UIcon')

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

// Below `wide` (800px) each task is a three-line block in the first column; the other columns are hidden
const wide = { class: { th: 'max-wide:hidden', td: 'max-wide:hidden' } }

const columns = computed<TableColumn<Task>[]>(() => [
  {
    accessorKey: 'title',
    header: sortHeader(t('list.task')),
    cell: ({ row }) => {
      const task = row.original
      const done = task.status === 'done'
      return h('div', { class: 'flex flex-col gap-1.5' }, [
        h('span', { class: ['font-bold wrap-anywhere', task.title ? 'text-highlighted' : 'text-dimmed'] }, task.title || t('common.untitled')),
        h('div', { class: 'flex flex-wrap items-center gap-2 wide:hidden' }, [
          h(StatusBadge, { status: task.status, size: 'xs' }),
          h(ProjectBadge, { project: projectOf(task.projectId), size: 'xs' }),
          h(ProgressBar, { value: task.progress, done, class: 'w-24' })
        ]),
        h('div', { class: 'flex items-center gap-3 wide:hidden' }, [
          h(DueLabel, { due: task.dueEndDate ?? task.dueDate, done }),
          h('span', { class: 'inline-flex items-center gap-1 text-xs text-muted tabular-nums' }, [
            h(UIcon, { name: 'i-lucide-pencil', class: 'size-3' }),
            relativeTime(task.updatedAt)
          ])
        ])
      ])
    },
    meta: { class: { td: 'max-w-96 whitespace-normal' } }
  },
  {
    accessorKey: 'status',
    header: sortHeader(t('list.status')),
    sortingFn: (a, b) => TASK_STATUSES.indexOf(a.original.status) - TASK_STATUSES.indexOf(b.original.status),
    cell: ({ row }) => h(StatusBadge, { status: row.original.status, size: 'xs' }),
    meta: wide
  },
  {
    id: 'project',
    accessorFn: row => projectOf(row.projectId)?.name ?? '',
    header: sortHeader(t('list.project')),
    cell: ({ row }) => h(ProjectBadge, { project: projectOf(row.original.projectId), size: 'xs' }),
    meta: wide
  },
  {
    accessorKey: 'progress',
    header: sortHeader(t('list.progress')),
    cell: ({ row }) => h(ProgressBar, { value: row.original.progress, done: row.original.status === 'done', class: 'w-24' }),
    meta: wide
  },
  {
    accessorKey: 'dueDate',
    header: sortHeader(t('list.due')),
    cell: ({ row }) => h(DueLabel, { due: row.original.dueEndDate ?? row.original.dueDate, done: row.original.status === 'done' }),
    meta: wide
  },
  {
    accessorKey: 'summary',
    header: t('list.summary'),
    cell: ({ row }) => h('span', { class: 'line-clamp-2 text-xs text-muted' }, row.original.summary),
    meta: { class: { th: 'max-wide:hidden', td: 'max-w-80 whitespace-normal max-wide:hidden' } }
  },
  {
    accessorKey: 'updatedAt',
    header: sortHeader(t('list.lastEdited')),
    cell: ({ row }) => h('span', { class: 'text-xs text-muted tabular-nums' }, relativeTime(row.original.updatedAt)),
    meta: wide
  }
])

const table = useTemplateRef('table')
const total = computed(() => data.value?.length ?? 0)
</script>

<template>
  <UDashboardPanel id="tasks">
    <template #header>
      <UDashboardNavbar :title="$t('nav.list')">
        <template #leading>
          <UDashboardSidebarCollapse />
        </template>
        <template #trailing>
          <UBadge :label="String(total)" variant="subtle" color="neutral" />
        </template>
        <template #right>
          <UButton icon="i-lucide-plus" :label="$t('common.newTask')" class="hidden sm:inline-flex" @click="openNewTask()" />
        </template>
      </UDashboardNavbar>
      <UDashboardToolbar>
        <template #left>
          <UInput v-model="q" icon="i-lucide-search" :placeholder="$t('common.search')" size="sm" class="w-20 sm:w-60" data-testid="table-search" />
          <USelect v-model="statusFilter" :items="statusItems" size="sm" class="w-32" />
          <USelectMenu v-model="projectFilter" :items="projectItems" value-key="value" size="sm" class="w-32 sm:w-44" />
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
          <span class="text-sm text-muted">{{ $t('common.noTasks') }}</span>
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
