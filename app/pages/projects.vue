<script setup lang="ts">
import type { Project } from '#shared/types'

const { t } = useI18n()

useHead({ title: () => `${t('nav.projects')} · Chickanban` })

const { projects, refresh } = useProjects()
const { refreshAll } = useTaskActions()
const toast = useToast()

const dialogOpen = ref(false)
const editingProject = ref<Project | null>(null)
const deleting = ref<Project | null>(null)

function openCreate() {
  editingProject.value = null
  dialogOpen.value = true
}

function openEdit(project: Project) {
  editingProject.value = project
  dialogOpen.value = true
}

async function patch(project: Project, body: Partial<{ hidden: boolean, sortOrder: number }>) {
  try {
    await $fetch(`/api/projects/${project.id}`, { method: 'PATCH', body })
    await refreshAll()
  } catch (error) {
    toast.add({ title: t('common.saveFailed'), description: errorMessage(error), color: 'error' })
    await refresh()
  }
}

async function move(index: number, delta: number) {
  const list = projects.value
  const target = list[index + delta]
  const current = list[index]
  if (!target || !current) return
  await $fetch(`/api/projects/${current.id}`, { method: 'PATCH', body: { sortOrder: target.sortOrder } })
  await $fetch(`/api/projects/${target.id}`, { method: 'PATCH', body: { sortOrder: current.sortOrder } })
  await refreshAll()
}

async function confirmDelete() {
  if (!deleting.value) return
  await $fetch(`/api/projects/${deleting.value.id}`, { method: 'DELETE' })
  deleting.value = null
  await refreshAll()
}
</script>

<template>
  <UDashboardPanel id="projects">
    <template #header>
      <UDashboardNavbar :title="$t('nav.projects')">
        <template #leading>
          <UDashboardSidebarCollapse />
        </template>
        <template #right>
          <UButton icon="i-lucide-plus" :label="$t('projects.add')" data-testid="project-add" @click="openCreate" />
        </template>
      </UDashboardNavbar>
    </template>

    <template #body>
      <div class="mx-auto w-full max-w-2xl space-y-4">
        <UEmpty v-if="!projects.length" icon="i-lucide-folder-kanban" :title="$t('projects.empty')" variant="naked" :actions="[{ label: $t('projects.add'), icon: 'i-lucide-plus', onClick: openCreate }]" />

        <ul v-else class="divide-y divide-default rounded-lg border border-default">
          <li v-for="(project, index) in projects" :key="project.id" class="flex items-center gap-2 px-3 py-2" :class="project.hidden ? 'opacity-60' : ''" data-testid="project-row">
            <span class="size-3.5 shrink-0 rounded-full" :class="COLOR_CLASSES[project.color].dot" />
            <button type="button" class="min-w-0 flex-1 truncate text-start text-sm font-bold hover:underline" @click="openEdit(project)">{{ project.name }}</button>
            <UTooltip :text="$t('projects.counts')">
              <span class="w-20 text-right text-xs text-muted tabular-nums">{{ project.openCount ?? 0 }} / {{ project.taskCount ?? 0 }}</span>
            </UTooltip>
            <UTooltip :text="project.hidden ? $t('projects.showOnBoard') : $t('projects.hideFromBoard')">
              <UButton :icon="project.hidden ? 'i-lucide-eye-off' : 'i-lucide-eye'" color="neutral" variant="ghost" size="xs" square :aria-label="project.hidden ? $t('projects.show') : $t('projects.hide')" @click="patch(project, { hidden: !project.hidden })" />
            </UTooltip>
            <UButton icon="i-lucide-arrow-up" color="neutral" variant="ghost" size="xs" square :aria-label="$t('projects.up')" :disabled="index === 0" @click="move(index, -1)" />
            <UButton icon="i-lucide-arrow-down" color="neutral" variant="ghost" size="xs" square :aria-label="$t('projects.down')" :disabled="index === projects.length - 1" @click="move(index, 1)" />
            <UButton icon="i-lucide-pencil" color="neutral" variant="ghost" size="xs" square :aria-label="$t('projects.editShort')" data-testid="project-edit" @click="openEdit(project)" />
            <UButton icon="i-lucide-trash-2" color="neutral" variant="ghost" size="xs" square :aria-label="$t('common.delete')" data-testid="project-delete" @click="deleting = project" />
          </li>
        </ul>
      </div>

      <ProjectDialog v-model:open="dialogOpen" :project="editingProject" @saved="refreshAll" />

      <UModal :open="Boolean(deleting)" :title="$t('projects.deleteTitle')" :ui="{ footer: 'justify-end' }" @update:open="(v: boolean) => { if (!v) deleting = null }">
        <template #body>
          <p class="text-sm">{{ $t('projects.deleteBody', { name: deleting?.name, count: deleting?.taskCount ?? 0 }) }}</p>
        </template>
        <template #footer>
          <UButton :label="$t('common.cancel')" color="neutral" variant="ghost" @click="deleting = null" />
          <UButton :label="$t('common.delete')" color="error" @click="confirmDelete" />
        </template>
      </UModal>
    </template>
  </UDashboardPanel>
</template>
