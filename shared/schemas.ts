import { z } from 'zod'
import { PROJECT_COLORS, TASK_STATUSES } from './types'
import { isDayKey } from './dates'

export const dayKeySchema = z.string().refine(isDayKey, '날짜 형식은 YYYY-MM-DD')
export const statusSchema = z.enum(TASK_STATUSES)
export const colorSchema = z.enum(PROJECT_COLORS)

export const progressSchema = z.number().int().min(0).max(100).nullable()

export const taskCreateSchema = z.object({
  title: z.string().trim().max(300).default(''),
  status: statusSchema.default('todo'),
  projectId: z.string().nullable().optional(),
  progress: progressSchema.optional(),
  summary: z.string().max(5000).optional(),
  body: z.string().max(200_000).optional(),
  dueDate: dayKeySchema.nullable().optional(),
  dueEndDate: dayKeySchema.nullable().optional()
})
export type TaskCreateInput = z.input<typeof taskCreateSchema>

export const taskPatchSchema = z.object({
  title: z.string().trim().max(300).optional(),
  status: statusSchema.optional(),
  projectId: z.string().nullable().optional(),
  progress: progressSchema.optional(),
  summary: z.string().max(5000).optional(),
  body: z.string().max(200_000).optional(),
  dueDate: dayKeySchema.nullable().optional(),
  dueEndDate: dayKeySchema.nullable().optional(),
  sortOrder: z.number().finite().optional()
})
export type TaskPatchInput = z.input<typeof taskPatchSchema>

export const taskListQuerySchema = z.object({
  q: z.string().trim().max(200).optional(),
  status: statusSchema.optional(),
  projectId: z.string().optional(),
  doneSince: dayKeySchema.optional(),
  openOnly: z.coerce.boolean().optional(),
  limit: z.coerce.number().int().min(1).max(2000).optional()
})
export type TaskListQuery = z.infer<typeof taskListQuerySchema>

export const worklogCreateSchema = z.object({
  date: dayKeySchema.optional(),
  content: z.string().trim().min(1).max(10_000)
})

export const worklogPatchSchema = z.object({
  date: dayKeySchema.optional(),
  content: z.string().trim().min(1).max(10_000).optional()
})

export const projectCreateSchema = z.object({
  name: z.string().trim().min(1).max(80),
  color: colorSchema.default('neutral')
})

export const projectPatchSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  color: colorSchema.optional(),
  hidden: z.boolean().optional(),
  sortOrder: z.number().finite().optional()
})

export const tokenCreateSchema = z.object({
  name: z.string().trim().min(1).max(80)
})
