import { describe, expect, it } from 'vitest'
import { addDays, dayKey, reportDay, reportHours, reportWeek, weekdayLabel } from '../../shared/dates'

describe('reportWeek (last Friday → this Thursday)', () => {
  it.each([
    ['2026-12-07', '2026-12-04', '2026-12-10'], // Mon
    ['2026-12-10', '2026-12-04', '2026-12-10'], // Thu
    ['2026-12-11', '2026-12-04', '2026-12-10'], // Fri: still reports the week that just ended Thursday
    ['2026-12-13', '2026-12-04', '2026-12-10'], // Sun
    ['2026-12-14', '2026-12-11', '2026-12-17'] // next Mon
  ])('anchor %s → %s ~ %s', (anchor, start, end) => {
    const week = reportWeek(anchor)
    expect(week.start).toBe(start)
    expect(week.end).toBe(end)
    expect(weekdayLabel(week.start)).toBe('금')
    expect(weekdayLabel(week.end)).toBe('목')
    expect(week.days).toHaveLength(7)
  })

  it('crosses month and year boundaries', () => {
    expect(reportWeek('2027-01-01')).toMatchObject({ start: '2026-12-25', end: '2026-12-31' })
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01')
  })

  it('buckets instants by the configured time zone', () => {
    expect(dayKey('2026-12-13T16:30:00Z', 'Asia/Seoul')).toBe('2026-12-14')
    expect(dayKey('2026-12-13T16:30:00Z', 'UTC')).toBe('2026-12-13')
  })
})

describe('report day (closes at 16:00)', () => {
  it.each([
    ['2026-12-14T00:00:00+09:00', '2026-12-14'],
    ['2026-12-14T15:59:59+09:00', '2026-12-14'],
    ['2026-12-14T16:00:00+09:00', '2026-12-15'],
    ['2026-12-31T17:00:00+09:00', '2027-01-01']
  ])('%s counts for %s', (at, day) => {
    expect(reportDay(at, 'Asia/Seoul')).toBe(day)
  })

  it('names the hours a day or a week covers', () => {
    expect(reportHours('2026-12-14')).toBe('12/13 16:00 – 12/14 16:00')
    expect(reportHours('2026-12-11', '2026-12-17')).toBe('12/10 16:00 – 12/17 16:00')
  })
})
