import type { Notice, NoticeKind, TaskStatus } from '#shared/types'

const GATHER_MS = 500
const MAX_SHOWN = 3 // more than this at once becomes a single count

const ICONS: Record<NoticeKind, string> = {
  taskCreated: 'i-lucide-plus',
  taskStatus: 'i-lucide-arrow-right',
  taskUpdated: 'i-lucide-pencil',
  taskDeleted: 'i-lucide-trash-2',
  worklogAdded: 'i-lucide-notebook-pen',
  projectCreated: 'i-lucide-folder-plus',
  projectUpdated: 'i-lucide-folder-pen',
  projectDeleted: 'i-lucide-folder-x',
  eventCreated: 'i-lucide-calendar-plus',
  eventUpdated: 'i-lucide-calendar-cog',
  eventDeleted: 'i-lucide-calendar-x'
}

// Made → green, changed → blue, removed → red
const COLORS: Record<NoticeKind, 'success' | 'info' | 'error'> = {
  taskCreated: 'success',
  taskStatus: 'info',
  taskUpdated: 'info',
  taskDeleted: 'error',
  worklogAdded: 'success',
  projectCreated: 'success',
  projectUpdated: 'info',
  projectDeleted: 'error',
  eventCreated: 'success',
  eventUpdated: 'info',
  eventDeleted: 'error'
}

/** Toasts for what MCP, the agent or a script changed. A task's toast opens it */
export function useNoticeToasts() {
  const toast = useToast()
  const { openTask } = useTaskActions()
  const { t } = useI18n()
  let pending: Notice[] = []
  let timer: ReturnType<typeof setTimeout> | undefined

  function show() {
    const notices = pending
    pending = []
    if (notices.length > MAX_SHOWN) {
      toast.add({ title: t('notice.many', { count: notices.length }), icon: 'i-lucide-bell', color: 'info' })
      return
    }
    for (const { kind, title, detail, taskId } of notices) {
      toast.add({
        title,
        description: kind === 'taskStatus' ? t(`status.${detail}`) : t(`notice.${kind}`),
        icon: ICONS[kind],
        color: kind === 'taskStatus' && detail === 'done' ? 'success' : COLORS[kind],
        // The new status in its lane's colour
        ui: kind === 'taskStatus' ? { description: `font-bold ${STATUS_CLASSES[detail as TaskStatus]?.text ?? ''}` } : undefined,
        onClick: taskId ? () => openTask(taskId) : undefined
      })
    }
  }

  tryOnScopeDispose(() => clearTimeout(timer))

  return (notice: Notice) => {
    pending.push(notice)
    clearTimeout(timer)
    timer = setTimeout(show, GATHER_MS)
  }
}
