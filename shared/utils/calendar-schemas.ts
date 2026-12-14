import { z } from 'zod'
import { toLocalISO } from './time'
import { TASK_STATUSES } from '../types'

// `local: true` also lets Z-suffixed strings (pre-floating deployments) and
// seconds-less ones through, so anything off the canonical 19-character
// `YYYY-MM-DDTHH:mm:ss` form is rewritten before it reaches the store and
// the two representations never mix
export const localDatetime = z.iso.datetime({ local: true })
  .transform(value => value.length === 19 ? value : toLocalISO(new Date(value)))

export const eventSchema = z.object({
  id: z.string().min(1),
  calendarId: z.string().min(1, '캘린더를 선택하세요'),
  title: z.string().min(1, '제목을 입력하세요').max(200),
  description: z.string().max(1000).optional(),
  start: localDatetime,
  end: localDatetime,
  allDay: z.boolean().optional(),
  taskId: z.string().optional(),
  status: z.enum(TASK_STATUSES).optional()
}).refine(event => new Date(event.end) > new Date(event.start), {
  message: '종료가 시작보다 빠릅니다',
  path: ['end']
})

export type EventSchema = z.output<typeof eventSchema>
