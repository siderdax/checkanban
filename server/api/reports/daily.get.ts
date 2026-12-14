import { z } from 'zod'
import { dayKeySchema } from '#shared/schemas'

export default defineEventHandler((event) => {
  const repo = useRepository()
  const { date } = queryValid(event, z.object({ date: dayKeySchema.optional() }))
  return repo.dailyReport(getUserId(event), date ?? repo.workDay())
})
