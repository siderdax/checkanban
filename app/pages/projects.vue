<script setup lang="ts">
import { PROJECT_COLORS, type Project, type ProjectColor } from '#shared/types'

useHead({ title: '프로젝트 · Chickanban' })

const { projects, refresh } = useProjects()
const { refreshAll } = useTaskActions()
const toast = useToast()

const newName = ref('')
const deleting = ref<Project | null>(null)

async function patch(project: Project, body: Partial<{ name: string, color: ProjectColor, hidden: boolean, sortOrder: number }>) {
  try {
    await $fetch(`/api/projects/${project.id}`, { method: 'PATCH', body })
    await refreshAll()
  } catch (error) {
    toast.add({ title: '저장 실패', description: errorMessage(error), color: 'error' })
    await refresh()
  }
}

async function add() {
  const name = newName.value.trim()
  if (!name) return
  await $fetch('/api/projects', { method: 'POST', body: { name } })
  newName.value = ''
  await refresh()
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

function rename(project: Project, event: Event) {
  const value = (event.target as HTMLInputElement).value.trim()
  if (value && value !== project.name) patch(project, { name: value })
}
</script>

<template>
  <UDashboardPanel id="projects">
    <template #header>
      <UDashboardNavbar title="프로젝트">
        <template #leading>
          <UDashboardSidebarCollapse />
        </template>
      </UDashboardNavbar>
    </template>

    <template #body>
      <div class="mx-auto w-full max-w-2xl space-y-4">
        <form class="flex gap-2" @submit.prevent="add">
          <UInput v-model="newName" placeholder="새 프로젝트" class="flex-1" data-testid="project-name" />
          <UButton type="submit" icon="i-lucide-plus" label="추가" :disabled="!newName.trim()" />
        </form>

        <ul class="divide-y divide-default rounded-lg border border-default">
          <li v-for="(project, index) in projects" :key="project.id" class="flex items-center gap-2 px-3 py-2" :class="project.hidden ? 'opacity-60' : ''">
            <UPopover>
              <button type="button" class="size-4 shrink-0 rounded-full ring-2 ring-default" :class="COLOR_CLASSES[project.color].dot" aria-label="색상" />
              <template #content>
                <div class="grid grid-cols-7 gap-1.5 p-2">
                  <button
                    v-for="color in PROJECT_COLORS"
                    :key="color"
                    type="button"
                    class="size-6 rounded-full"
                    :class="[COLOR_CLASSES[color].dot, project.color === color ? 'ring-2 ring-offset-2 ring-offset-default ring-(--ui-border-inverted)' : '']"
                    :aria-label="color"
                    @click="patch(project, { color })"
                  />
                </div>
              </template>
            </UPopover>
            <input
              :value="project.name"
              class="min-w-0 flex-1 bg-transparent text-sm font-bold outline-none"
              @change="rename(project, $event)"
              @keydown.enter="($event.target as HTMLInputElement).blur()"
            >
            <span class="w-20 text-right text-xs text-muted tabular-nums">{{ project.openCount ?? 0 }} / {{ project.taskCount ?? 0 }}</span>
            <UTooltip :text="project.hidden ? '보드에 표시' : '보드에서 숨김'">
              <UButton :icon="project.hidden ? 'i-lucide-eye-off' : 'i-lucide-eye'" color="neutral" variant="ghost" size="xs" square :aria-label="project.hidden ? '표시' : '숨김'" @click="patch(project, { hidden: !project.hidden })" />
            </UTooltip>
            <UButton icon="i-lucide-arrow-up" color="neutral" variant="ghost" size="xs" square aria-label="위로" :disabled="index === 0" @click="move(index, -1)" />
            <UButton icon="i-lucide-arrow-down" color="neutral" variant="ghost" size="xs" square aria-label="아래로" :disabled="index === projects.length - 1" @click="move(index, 1)" />
            <UButton icon="i-lucide-trash-2" color="neutral" variant="ghost" size="xs" square aria-label="삭제" @click="deleting = project" />
          </li>
        </ul>
      </div>

      <UModal :open="Boolean(deleting)" title="프로젝트 삭제" :ui="{ footer: 'justify-end' }" @update:open="(v: boolean) => { if (!v) deleting = null }">
        <template #body>
          <p class="text-sm">“{{ deleting?.name }}” 삭제 시 작업 {{ deleting?.taskCount ?? 0 }}개는 프로젝트 없음으로 남습니다.</p>
        </template>
        <template #footer>
          <UButton label="취소" color="neutral" variant="ghost" @click="deleting = null" />
          <UButton label="삭제" color="error" @click="confirmDelete" />
        </template>
      </UModal>
    </template>
  </UDashboardPanel>
</template>
