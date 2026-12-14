import { eventSchema } from '#shared/utils/calendar-schemas'

export default defineEventHandler(async (event) => {
  const body = await readValid(event, eventSchema)
  try {
    return useWriter(event).upsertEvent(getUserId(event), body)
  } catch (error) {
    badRequest(error instanceof Error ? error.message : String(error))
  }
})
