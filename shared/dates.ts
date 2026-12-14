export const DEFAULT_TIMEZONE = 'Asia/Seoul'

const WEEKDAYS = {
  ko: ['일', '월', '화', '수', '목', '금', '토'],
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
} as const

export type DayLocale = keyof typeof WEEKDAYS

/** YYYY-MM-DD of an instant in the given time zone. */
export function dayKey(value: Date | string | number = new Date(), timeZone = DEFAULT_TIMEZONE): string {
  const date = value instanceof Date ? value : new Date(value)
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(date)
}

export function isDayKey(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

/** The daily report is due at this hour; what comes later belongs to the next day's report */
export const REPORT_CUTOFF_HOUR = 16

/** The report day of an instant: day D runs from 16:00 on D-1 up to 16:00 on D. */
export function reportDay(value: Date | string | number = new Date(), timeZone = DEFAULT_TIMEZONE): string {
  return dayKey(new Date(value).getTime() + (24 - REPORT_CUTOFF_HOUR) * 3_600_000, timeZone)
}

/** "12/13 16:00 – 12/14 16:00": the clock time covered by the report days `start` to `end` */
export function reportHours(start: string, end = start): string {
  const at = (day: string) => `${Number(day.slice(5, 7))}/${Number(day.slice(8))} ${REPORT_CUTOFF_HOUR}:00`
  return `${at(addDays(start, -1))} – ${at(end)}`
}

/** Calendar arithmetic on YYYY-MM-DD keys, independent of the host time zone. */
export function addDays(day: string, amount: number): string {
  const date = new Date(`${day}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + amount)
  return date.toISOString().slice(0, 10)
}

/** 0 = Sunday … 6 = Saturday */
export function weekday(day: string): number {
  return new Date(`${day}T00:00:00Z`).getUTCDay()
}

export function weekdayLabel(day: string, locale: DayLocale = 'ko'): string {
  return WEEKDAYS[locale][weekday(day)]!
}

export function isWeekend(day: string): boolean {
  const value = weekday(day)
  return value === 0 || value === 6
}

/**
 * Report week: last week's Friday through this week's Thursday.
 * "This week" is the Monday–Sunday week that contains the anchor day.
 */
export function reportWeek(anchor: string): { start: string, end: string, days: string[] } {
  const monday = addDays(anchor, -((weekday(anchor) + 6) % 7))
  const start = addDays(monday, -3)
  const end = addDays(monday, 3)
  const days: string[] = []
  for (let day = start; day <= end; day = addDays(day, 1)) days.push(day)
  return { start, end, days }
}

export function shortDay(day: string, locale: DayLocale = 'ko'): string {
  const [, month, date] = day.split('-')
  return `${Number(month)}/${Number(date)} ${weekdayLabel(day, locale)}`
}

const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export function longDay(day: string, locale: DayLocale = 'ko'): string {
  const [year, month, date] = day.split('-')
  if (locale === 'en') return `${weekdayLabel(day, 'en')}, ${MONTHS_EN[Number(month) - 1]} ${Number(date)}, ${year}`
  return `${year}년 ${Number(month)}월 ${Number(date)}일 (${weekdayLabel(day)})`
}

/** Days from `from` to `to` (positive when `to` is later). */
export function diffDays(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000)
}
