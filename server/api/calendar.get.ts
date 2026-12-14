import { z } from 'zod'
import { dayKeySchema } from '#shared/schemas'

export default defineEventHandler((event) => {
  const { start, end } = queryValid(event, z.object({ start: dayKeySchema, end: dayKeySchema })
    .refine(range => range.start <= range.end, '기간이 올바르지 않습니다'))
  return useRepository().calendar(getUserId(event), start, end)
})
