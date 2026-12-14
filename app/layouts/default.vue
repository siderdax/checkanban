<script setup lang="ts">
import type { CommandPaletteGroup, CommandPaletteItem, NavigationMenuItem } from '@nuxt/ui'
import type { Task } from '#shared/types'
import { STATUS_META } from '#shared/types'

const { t } = useI18n()

const open = ref(false)
const route = useRoute()
const { openNewTask, openTask } = useTaskActions()
const { openChat, open: chatOpen } = useChatPanel()
const { projectOf } = useProjects()

const close = () => { open.value = false }

const links = computed<NavigationMenuItem[][]>(() => [[
  { label: t('nav.board'), icon: 'i-lucide-square-kanban', to: '/', onSelect: close },
  { label: t('nav.list'), icon: 'i-lucide-table-2', to: '/tasks', onSelect: close },
  { label: t('nav.daily'), icon: 'i-lucide-calendar-check', to: '/daily', onSelect: close },
  { label: t('nav.weekly'), icon: 'i-lucide-calendar-range', to: '/weekly', onSelect: close },
  { label: t('nav.calendar'), icon: 'i-lucide-calendar-days', to: '/calendar', onSelect: close },
  { label: t('nav.projects'), icon: 'i-lucide-folder-kanban', to: '/projects', onSelect: close }
], [
  { label: t('nav.agent'), icon: 'i-lucide-bot', onSelect: () => { close(); openChat() } },
  { label: t('nav.settings'), icon: 'i-lucide-settings', to: '/settings', onSelect: close }
]])

// Command palette (⌘K): navigation, actions, tasks
const searchTerm = ref('')
const { data: searchTasks } = useFetch<Task[]>('/api/tasks', {
  key: 'search-tasks',
  query: { limit: 2000 },
  default: () => [],
  lazy: true,
  server: false
})

const groups = computed<CommandPaletteGroup<CommandPaletteItem>[]>(() => [{
  id: 'actions',
  label: t('cmd.actions'),
  items: [
    { label: t('common.newTask'), icon: 'i-lucide-plus', kbds: ['n'], onSelect: () => openNewTask() },
    { label: t('cmd.askAgent'), icon: 'i-lucide-bot', kbds: ['a'], onSelect: () => openChat() }
  ]
}, {
  id: 'links',
  label: t('cmd.goto'),
  items: links.value.flat().filter(link => link.to).map(link => ({ label: link.label, icon: link.icon, to: link.to }))
}, {
  id: 'tasks',
  label: t('cmd.tasks'),
  items: (searchTasks.value ?? []).map(task => ({
    id: task.id,
    label: task.title || t('common.untitledParen'),
    suffix: [projectOf(task.projectId)?.name, statusLabel(task.status)].filter(Boolean).join(' · '),
    icon: STATUS_META[task.status].icon,
    onSelect: () => openTask(task.id)
  }))
}])

defineShortcuts({
  // On the calendar `n` drafts an event instead (useCalendar)
  'n': () => { if (!route.path.startsWith('/calendar')) openNewTask() },
  'a': () => { chatOpen.value = !chatOpen.value },
  'g-b': () => navigateTo('/'),
  'g-l': () => navigateTo('/tasks'),
  'g-d': () => navigateTo('/daily'),
  'g-w': () => navigateTo('/weekly'),
  'g-c': () => navigateTo('/calendar'),
  'g-p': () => navigateTo('/projects')
})

watch(() => route.fullPath, close)
</script>

<template>
  <UDashboardGroup unit="rem" storage-key="checkanban-dashboard">
    <UDashboardSidebar
      id="default"
      v-model:open="open"
      collapsible
      resizable
      :default-size="14"
      :min-size="12"
      :max-size="20"
      class="bg-elevated/25"
      :ui="{ footer: 'lg:border-t lg:border-default' }"
    >
      <template #header="{ collapsed }">
        <NuxtLink to="/" class="flex items-center gap-2 px-1" @click="close">
          <img src="/favicon.svg" alt="" class="size-7 shrink-0 rounded-md">
          <span v-if="!collapsed" class="truncate text-sm font-extrabold">Chickanban</span>
        </NuxtLink>
      </template>

      <template #default="{ collapsed }">
        <UButton
          :label="collapsed ? undefined : t('common.newTask')"
          icon="i-lucide-plus"
          :square="collapsed"
          block
          data-testid="sidebar-new-task"
          @click="openNewTask(); close()"
        />
        <UDashboardSearchButton :collapsed="collapsed" :label="$t('common.search')" class="bg-transparent ring-default" />
        <UNavigationMenu :collapsed="collapsed" :items="links[0]" orientation="vertical" tooltip />
        <UNavigationMenu :collapsed="collapsed" :items="links[1]" orientation="vertical" tooltip class="mt-auto" />
      </template>

      <template #footer="{ collapsed }">
        <UserMenu :collapsed="collapsed" />
      </template>
    </UDashboardSidebar>

    <UDashboardSearch
      v-model:search-term="searchTerm"
      :groups="groups"
      :color-mode="false"
      :fuse="{ resultLimit: 30 }"
      :placeholder="$t('cmd.placeholder')"
    />

    <slot />

    <TaskPeek />
    <NewTaskModal />
    <ChatSlideover />
  </UDashboardGroup>
</template>
