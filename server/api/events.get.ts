import { z } from 'zod'
import { localDatetime } from '#shared/utils/calendar-schemas'

const MAX_RANGE = 120 * 86_400_000

const querySchema = z.object({
  start: localDatetime,
  end: localDatetime,
  done: z.enum(['0', '1']).optional()
}).refine(q => new Date(q.end).getTime() - new Date(q.start).getTime() <= MAX_RANGE, '기간이 너무 깁니다')

export default defineEventHandler((event) => {
  const query = queryValid(event, querySchema)
  return useRepository().listEvents(getUserId(event), query.start, query.end, { includeDone: query.done === '1' })
})
