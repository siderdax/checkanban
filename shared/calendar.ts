import type { Task } from './types'
import { addDays, dayKey, diffDays, weekday } from './dates'

/** A task on the calendar runs from the day it was created to its due day (or the end of its due range). */
export interface TaskSpan {
  start: string
  end: string
}

export function taskSpan(task: Pick<Task, 'createdAt' | 'dueDate' | 'dueEndDate'>, timeZone?: string): TaskSpan | null {
  if (!task.dueDate) return null
  const end = task.dueEndDate && task.dueEndDate > task.dueDate ? task.dueEndDate : task.dueDate
  const created = dayKey(task.createdAt, timeZone)
  // Created after its due date (back-dated deadline): draw the due range alone.
  const start = created <= task.dueDate ? created : task.dueDate
  return { start, end }
}

export function overlaps(span: TaskSpan, start: string, end: string): boolean {
  return span.start <= end && span.end >= start
}

/** Monday of the week containing `day` (weeks start on Monday). */
export function weekStart(day: string): string {
  return addDays(day, -((weekday(day) + 6) % 7))
}

export function weekDays(day: string): string[] {
  const monday = weekStart(day)
  return Array.from({ length: 7 }, (_, index) => addDays(monday, index))
}

export function monthStart(day: string): string {
  return `${day.slice(0, 8)}01`
}

export function addMonths(day: string, amount: number): string {
  const [year, month] = day.split('-').map(Number) as [number, number]
  const total = year * 12 + (month - 1) + amount
  return `${Math.floor(total / 12)}-${String(total % 12 + 1).padStart(2, '0')}-01`
}

/** The weeks (Monday-first) a month view shows: every week touching the month, 4–6 rows. */
export function monthWeeks(day: string): string[][] {
  const first = monthStart(day)
  const last = addDays(addMonths(first, 1), -1)
  const weeks: string[][] = []
  for (let monday = weekStart(first); monday <= last; monday = addDays(monday, 7)) {
    weeks.push(weekDays(monday))
  }
  return weeks
}

export interface PlacedBar<T> {
  item: T
  span: TaskSpan
  colStart: number
  colSpan: number
  lane: number
  continuesBefore: boolean
  continuesAfter: boolean
}

/**
 * Lane packing for one row of consecutive days. Bars with a lower `priority` claim lanes first
 * (e.g. open tasks before done ones), then earlier starts, then longer bars; each takes the
 * first lane where it fits.
 */
export function layoutBars<T>(items: { item: T, span: TaskSpan, priority?: number }[], days: string[]): PlacedBar<T>[] {
  const first = days[0]
  const last = days[days.length - 1]
  if (!first || !last) return []

  const placed = items
    .filter(({ span }) => overlaps(span, first, last))
    .map(({ item, span, priority = 0 }) => {
      const colStart = Math.max(0, diffDays(first, span.start))
      const colEnd = Math.min(days.length - 1, diffDays(first, span.end))
      return { item, span, priority, colStart, colSpan: colEnd - colStart + 1 }
    })
    .sort((a, b) => a.priority - b.priority || a.colStart - b.colStart || b.colSpan - a.colSpan || a.span.end.localeCompare(b.span.end))

  // Each lane keeps a per-column occupancy map.
  const lanes: boolean[][] = []
  const fits = (lane: boolean[], start: number, span: number) => lane.slice(start, start + span).every(taken => !taken)

  return placed.map(({ priority: _, ...bar }) => {
    let lane = lanes.findIndex(columns => fits(columns, bar.colStart, bar.colSpan))
    if (lane === -1) {
      lane = lanes.length
      lanes.push(Array.from({ length: days.length }, () => false))
    }
    for (let column = bar.colStart; column < bar.colStart + bar.colSpan; column++) lanes[lane]![column] = true
    return {
      ...bar,
      lane,
      continuesBefore: bar.span.start < first,
      continuesAfter: bar.span.end > last
    }
  })
}

/** Move a task's due day (and the end of its due range) by `delta` days. */
export function shiftDue(task: Pick<Task, 'dueDate' | 'dueEndDate'>, delta: number): { dueDate: string | null, dueEndDate: string | null } {
  return {
    dueDate: task.dueDate ? addDays(task.dueDate, delta) : null,
    dueEndDate: task.dueEndDate ? addDays(task.dueEndDate, delta) : null
  }
}
