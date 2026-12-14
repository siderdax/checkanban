import { describe, expect, it } from 'vitest'
import { addMonths, layoutBars, monthWeeks, shiftDue, taskSpan, weekDays } from '../../shared/calendar'

const task = (createdAt: string, dueDate: string | null, dueEndDate: string | null = null) => ({ createdAt, dueDate, dueEndDate })

describe('taskSpan (created day → due day)', () => {
  it('runs from the creation day in the app time zone to the due day', () => {
    // 2026-12-09T16:00Z is already 12/10 in Seoul
    expect(taskSpan(task('2026-12-09T16:00:00Z', '2026-12-18'), 'Asia/Seoul')).toEqual({ start: '2026-12-10', end: '2026-12-18' })
  })

  it('ends at the end of a due range', () => {
    expect(taskSpan(task('2026-12-01T01:00:00Z', '2026-12-10', '2026-12-12'), 'Asia/Seoul')).toEqual({ start: '2026-12-01', end: '2026-12-12' })
  })

  it('has no span without a due date', () => {
    expect(taskSpan(task('2026-12-01T01:00:00Z', null), 'Asia/Seoul')).toBeNull()
  })

  it('draws only the due range when created after the deadline', () => {
    expect(taskSpan(task('2026-12-20T01:00:00Z', '2026-12-10'), 'Asia/Seoul')).toEqual({ start: '2026-12-10', end: '2026-12-10' })
  })
})

describe('month grid', () => {
  it('starts weeks on Monday and covers the whole month', () => {
    const weeks = monthWeeks('2026-12-14')
    expect(weeks[0]![0]).toBe('2026-11-30')
    expect(weeks.at(-1)!.at(-1)).toBe('2027-01-03')
    expect(weeks).toHaveLength(5)
    expect(weekDays('2026-12-13')[0]).toBe('2026-12-07')
  })

  it('steps months across years', () => {
    expect(addMonths('2026-12-14', 1)).toBe('2027-01-01')
    expect(addMonths('2026-01-31', -1)).toBe('2025-12-01')
  })
})

describe('layoutBars', () => {
  const days = weekDays('2026-12-14') // Mon 14 … Sun 20

  it('clips bars to the row and marks continuation', () => {
    const [bar] = layoutBars([{ item: 'a', span: { start: '2026-12-10', end: '2026-12-16' } }], days)
    expect(bar).toMatchObject({ colStart: 0, colSpan: 3, lane: 0, continuesBefore: true, continuesAfter: false })
  })

  it('stacks overlapping bars and reuses free lanes', () => {
    const bars = layoutBars([
      { item: 'a', span: { start: '2026-12-14', end: '2026-12-15' } },
      { item: 'b', span: { start: '2026-12-15', end: '2026-12-17' } },
      { item: 'c', span: { start: '2026-12-16', end: '2026-12-16' } }
    ], days)
    const lane = Object.fromEntries(bars.map(bar => [bar.item, bar.lane]))
    expect(lane).toEqual({ a: 0, b: 1, c: 0 })
  })

  it('lets higher-priority bars claim the top lanes', () => {
    const bars = layoutBars([
      { item: 'done', span: { start: '2026-12-14', end: '2026-12-20' }, priority: 1 },
      { item: 'open', span: { start: '2026-12-16', end: '2026-12-16' }, priority: 0 },
      { item: 'late', span: { start: '2026-12-18', end: '2026-12-19' }, priority: 0 }
    ], days)
    const lane = Object.fromEntries(bars.map(bar => [bar.item, bar.lane]))
    expect(lane).toEqual({ open: 0, late: 0, done: 1 })
  })

  it('drops bars outside the row', () => {
    expect(layoutBars([{ item: 'a', span: { start: '2026-12-01', end: '2026-12-13' } }], days)).toEqual([])
  })
})

describe('shiftDue', () => {
  it('moves the due day and the end of the range together', () => {
    expect(shiftDue({ dueDate: '2026-12-30', dueEndDate: '2027-01-02' }, 3)).toEqual({ dueDate: '2027-01-02', dueEndDate: '2027-01-05' })
    expect(shiftDue({ dueDate: '2026-12-10', dueEndDate: null }, -1)).toEqual({ dueDate: '2026-12-09', dueEndDate: null })
  })
})
