import { eventSchema } from '#shared/utils/calendar-schemas'
import { TASK_EVENT_PREFIX } from '#shared/utils/calendar-types'

// Upsert: the client replays queued offline changes, so PATCH may arrive for an event it created.
// Task events write through to the task (due date, project, title).
export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')!
  const body = await readValid(event, eventSchema)
  if (body.id !== id) badRequest('id가 일치하지 않습니다.')
  const repo = useWriter(event)
  const userId = getUserId(event)
  try {
    if (id.startsWith(TASK_EVENT_PREFIX)) return repo.updateTaskFromEvent(userId, body) ?? notFound()
    return repo.upsertEvent(userId, body)
  } catch (error) {
    badRequest(error instanceof Error ? error.message : String(error))
  }
})
