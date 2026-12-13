import { z } from 'zod'
import { dayKeySchema } from '#shared/schemas'

export default defineEventHandler((event) => {
  const { start, end } = queryValid(event, z.object({ start: dayKeySchema, end: dayKeySchema }))
  return useRepository().activeDays(getUserId(event), start, end)
})
