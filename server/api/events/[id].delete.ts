import { TASK_EVENT_PREFIX } from '#shared/utils/calendar-types'

// Idempotent (offline replays). Tasks are deleted from the task itself, not the calendar.
export default defineEventHandler((event) => {
  const id = getRouterParam(event, 'id')!
  if (id.startsWith(TASK_EVENT_PREFIX)) badRequest('작업은 작업 화면에서 삭제합니다.')
  useWriter(event).deleteEvent(getUserId(event), id)
  return { ok: true }
})
