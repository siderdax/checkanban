import type { TaskPatchInput } from '#shared/schemas'
import type { Task } from '#shared/types'
import { addDays, diffDays } from '#shared/dates'
import { shiftDue } from '#shared/calendar'

export type CalendarDragKind = 'move' | 'schedule'

const DRAG_THRESHOLD = 5

/** The day under a viewport point: week rows carry `data-week` (their Monday) and split into 7 columns. */
function dayAt(x: number, y: number): string | null {
  const row = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-week]')
  if (!row?.dataset.week) return null
  const rect = row.getBoundingClientRect()
  const column = Math.min(6, Math.max(0, Math.floor((x - rect.left) / rect.width * 7)))
  return addDays(row.dataset.week, column)
}

/**
 * Pointer drag on the calendar.
 * - `move`: drag a bar; its due day (and due range) shifts by the days travelled. The start (creation day) stays.
 * - `schedule`: drag an undated task onto a day to give it that due date.
 * A press that never travels is a click and opens the task.
 */
export function useCalendarDrag(onDrop: (task: Task, patch: TaskPatchInput) => void, onClick: (task: Task) => void) {
  const state = reactive({
    task: null as Task | null,
    kind: 'move' as CalendarDragKind,
    origin: null as string | null,
    hover: null as string | null,
    x: 0,
    y: 0
  })

  /** The patch the drag would apply if dropped now. */
  const patch = computed<TaskPatchInput | null>(() => {
    if (!state.task || !state.hover) return null
    if (state.kind === 'schedule') return { dueDate: state.hover, dueEndDate: null }
    if (!state.origin) return null
    const delta = diffDays(state.origin, state.hover)
    return delta ? shiftDue(state.task, delta) : null
  })

  function suppressSelection(on: boolean) {
    document.body.classList.toggle('select-none', on)
    window.getSelection()?.removeAllRanges()
  }

  function start(event: PointerEvent, task: Task, kind: CalendarDragKind) {
    if (event.button !== 0) return
    const startX = event.clientX
    const startY = event.clientY
    const origin = kind === 'move' ? dayAt(startX, startY) : null
    let active = false

    const move = (e: PointerEvent) => {
      if (!active) {
        if (Math.hypot(e.clientX - startX, e.clientY - startY) < DRAG_THRESHOLD) return
        active = true
        Object.assign(state, { task, kind, origin })
        suppressSelection(true)
      }
      state.x = e.clientX
      state.y = e.clientY
      state.hover = dayAt(e.clientX, e.clientY)
    }

    const end = (e: PointerEvent) => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      if (!active) {
        if (e.type === 'pointerup') onClick(task)
        return
      }
      const result = e.type === 'pointerup' ? patch.value : null
      Object.assign(state, { task: null, origin: null, hover: null })
      suppressSelection(false)
      if (result) onDrop(task, result)
    }

    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  }

  return { state, patch, start }
}
