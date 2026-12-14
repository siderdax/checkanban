import type { ProjectColor, TaskStatus } from '../types'

export type CalendarView = 'day' | 'week' | 'month' | 'year'

export interface DateRange {
  start: Date
  end: Date
}

/** A calendar is a project (or `none`: tasks without a project and plain events). */
export interface Calendar {
  id: string
  name: string
  color: ProjectColor
}

/**
 * Datetimes are floating local `YYYY-MM-DDTHH:mm:ss` strings; all-day events end at midnight
 * after their last day. Task events (`task_<id>`) are drawn from a task's creation day to its due day.
 */
export interface CalendarEvent {
  id: string
  calendarId: string
  title: string
  description?: string
  start: string
  end: string
  allDay?: boolean
  taskId?: string
  status?: TaskStatus
}

export const TASK_EVENT_PREFIX = 'task_'
export const NO_PROJECT_CALENDAR = 'none'
