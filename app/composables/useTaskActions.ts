import type { TaskCreateInput, TaskPatchInput } from '#shared/schemas'
import type { TaskDetail, TaskStatus } from '#shared/types'

export interface NewTaskDefaults { status?: TaskStatus, projectId?: string | null, dueDate?: string | null }

export const LIST_KEYS = ['board', 'tasks-list', 'search-tasks', 'projects', 'daily', 'weekly', 'stats', 'active-days', 'calendar', 'calendars', 'quick-worklog-tasks']

/** Global UI state: task peek, new-task modal, chat — plus task mutations that refresh all views. */
export function useTaskActions() {
  const peekId = useState<string | null>('peek-task', () => null)
  const newTaskOpen = useState('new-task-open', () => false)
  const newTaskDefaults = useState<NewTaskDefaults>('new-task-defaults', () => ({}))
  const toast = useToast()

  function openTask(id: string) {
    peekId.value = id
  }

  function closeTask() {
    peekId.value = null
  }

  function openNewTask(defaults: NewTaskDefaults = {}) {
    newTaskDefaults.value = defaults
    newTaskOpen.value = true
  }

  /** Refresh list-type views (board, table, reports). Open task details manage their own state. */
  async function refreshAll() {
    await refreshNuxtData(LIST_KEYS)
  }

  async function createTask(input: TaskCreateInput) {
    const task = await $fetch<TaskDetail>('/api/tasks', { method: 'POST', body: input })
    await refreshAll()
    return task
  }

  async function updateTask(id: string, patch: TaskPatchInput, options: { refresh?: boolean } = {}) {
    try {
      const task = await $fetch<TaskDetail>(`/api/tasks/${id}`, { method: 'PATCH', body: patch })
      if (options.refresh !== false) await refreshAll()
      return task
    } catch (error) {
      toast.add({ title: tr('common.saveFailed'), description: errorMessage(error), color: 'error' })
      throw error
    }
  }

  async function deleteTask(id: string) {
    await $fetch(`/api/tasks/${id}`, { method: 'DELETE' })
    if (peekId.value === id) peekId.value = null
    await refreshAll()
    toast.add({ title: tr('common.deleted'), color: 'neutral', icon: 'i-lucide-trash-2' })
  }

  return {
    peekId,
    newTaskOpen,
    newTaskDefaults,
    openTask,
    closeTask,
    openNewTask,
    createTask,
    updateTask,
    deleteTask,
    refreshAll
  }
}
