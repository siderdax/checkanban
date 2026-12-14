import { addDays, addMinutes, set, startOfDay } from 'date-fns'

export interface QuickEvent {
  title: string
  start: Date
  end: Date
  allDay: boolean
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']
const EN_WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']
const EN_MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

interface Span { start: number, end: number }

const DAY_PATTERNS: { re: RegExp, day: (match: RegExpExecArray, now: Date) => Date | null }[] = [
  {
    // 2026-12-20, 2026.12.20
    re: /(\d{4})[-./](\d{1,2})[-./](\d{1,2})일?/,
    day: m => new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  },
  {
    // 12월 20일, 12/20 — this year, or next year once the date has passed
    re: /(\d{1,2})\s*(?:월\s*|\/)(\d{1,2})일?/,
    day: (m, now) => {
      const date = new Date(now.getFullYear(), Number(m[1]) - 1, Number(m[2]))
      return date < startOfDay(now) ? new Date(now.getFullYear() + 1, Number(m[1]) - 1, Number(m[2])) : date
    }
  },
  {
    // Dec 20, December 20th — this year, or next year once the date has passed
    re: /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b/i,
    day: (m, now) => {
      const month = EN_MONTHS.indexOf(m[1]!.toLowerCase())
      const date = new Date(now.getFullYear(), month, Number(m[2]))
      return date < startOfDay(now) ? new Date(now.getFullYear() + 1, month, Number(m[2])) : date
    }
  },
  { re: /\btoday\b/i, day: (_, now) => startOfDay(now) },
  { re: /\bday after tomorrow\b/i, day: (_, now) => addDays(startOfDay(now), 2) },
  { re: /\btomorrow\b/i, day: (_, now) => addDays(startOfDay(now), 1) },
  {
    // (this|next) friday — a bare weekday is the next one, today included
    re: /\b(?:(this|next)\s+)?(sun|mon|tue|wed|thu|fri|sat)(?:day|sday|nesday|rsday|urday)?\b/i,
    day: (m, now) => {
      const target = EN_WEEKDAYS.indexOf(m[2]!.toLowerCase())
      const today = startOfDay(now)
      if (m[1]) {
        const monday = addDays(today, -((today.getDay() + 6) % 7))
        return addDays(monday, (target + 6) % 7 + (m[1].toLowerCase() === 'this' ? 0 : 7))
      }
      return addDays(today, (target - today.getDay() + 7) % 7)
    }
  },
  { re: /오늘/, day: (_, now) => startOfDay(now) },
  { re: /내일/, day: (_, now) => addDays(startOfDay(now), 1) },
  { re: /모레/, day: (_, now) => addDays(startOfDay(now), 2) },
  { re: /글피/, day: (_, now) => addDays(startOfDay(now), 3) },
  {
    // (이번 주|다음 주) 금요일 — a bare weekday is the next one, today included
    re: /(?:(이번\s*주|다음\s*주|담주)\s*)?([일월화수목금토])요일/,
    day: (m, now) => {
      const target = WEEKDAYS.indexOf(m[2]!)
      const today = startOfDay(now)
      if (m[1]) {
        // Weeks start on Monday
        const monday = addDays(today, -((today.getDay() + 6) % 7))
        const offset = (target + 6) % 7
        return addDays(monday, offset + (m[1].startsWith('이번') ? 0 : 7))
      }
      return addDays(today, (target - today.getDay() + 7) % 7)
    }
  }
]

// 오후 3시 반, 15:30, 3시 20분 — `오전/오후` optional, hours under 7 without it read as afternoon
const TIME = String.raw`(오전|오후|아침|저녁|밤)?\s*(\d{1,2})(?::(\d{2})|\s*시(?:\s*(\d{1,2})\s*분|\s*(반))?)`
const RANGE_RE = new RegExp(`${TIME}\\s*(?:~|-|부터)\\s*${TIME}(?:\\s*까지)?`)
const TIME_RE = new RegExp(`${TIME}(?:\\s*에)?`)

// 3pm, 3:30 pm — the meridiem is what tells it apart from a stray number
const EN_CLOCK = String.raw`(\d{1,2})(?::(\d{2}))?`
const EN_RANGE_RE = new RegExp(`(?:from\\s+)?${EN_CLOCK}\\s*(am|pm)?\\s*(?:-|–|~|to|until)\\s*${EN_CLOCK}\\s*(am|pm)\\b`, 'i')
const EN_TIME_RE = new RegExp(`(?:at\\s+)?${EN_CLOCK}\\s*(am|pm)\\b`, 'i')

function enMinutes(hourText: string, minuteText: string | undefined, meridiem: string): number | null {
  let hour = Number(hourText)
  const minute = minuteText ? Number(minuteText) : 0
  if (hour < 1 || hour > 12 || minute > 59) return null
  const pm = meridiem.toLowerCase() === 'pm'
  if (pm && hour < 12) hour += 12
  if (!pm && hour === 12) hour = 0
  return hour * 60 + minute
}

function toMinutes(m: RegExpExecArray, offset: number): number | null {
  const meridiem = m[offset]
  let hour = Number(m[offset + 1])
  const minute = m[offset + 2] ? Number(m[offset + 2]) : m[offset + 3] ? Number(m[offset + 3]) : m[offset + 4] ? 30 : 0
  if (hour > 24 || minute > 59) return null
  if ((meridiem === '오후' || meridiem === '저녁' || meridiem === '밤') && hour < 12) hour += 12
  if ((meridiem === '오전' || meridiem === '아침') && hour === 12) hour = 0
  if (!meridiem && !m[offset + 2] && hour >= 1 && hour <= 6) hour += 12
  return hour * 60 + minute
}

function strip(text: string, spans: Span[]): string {
  let result = text
  for (const span of [...spans].sort((a, b) => b.start - a.start)) {
    result = `${result.slice(0, span.start)} ${result.slice(span.end)}`
  }
  return result.replace(/\s+/g, ' ').replace(/^\s*(에|에서|부터|at|on|from|to)\s+/i, '').replace(/\s+(at|on|from|to|by)$/i, '').trim()
}

/**
 * Reads "내일 오후 3시 회의", "금요일 10:30~12시 리뷰", "12/20 워크숍" into a title and a time.
 * A day without a time is an all-day event; no day means today. Returns `null` when there is
 * no date or time in it, the caller picks one.
 */
export async function parseQuickEvent(text: string, now = new Date()): Promise<QuickEvent | null> {
  const phrase = text.trim()
  if (!phrase) return null

  const spans: Span[] = []
  let day: Date | null = null
  for (const pattern of DAY_PATTERNS) {
    const match = pattern.re.exec(phrase)
    if (!match) continue
    day = pattern.day(match, now)
    if (day && !Number.isNaN(day.getTime())) {
      spans.push({ start: match.index, end: match.index + match[0].length })
      break
    }
    day = null
  }

  // Look for the time outside the date already taken
  const rest = spans.length ? strip(phrase, spans) : phrase
  let startMinutes: number | null = null
  let endMinutes: number | null = null
  let timeSpan: Span | null = null

  const enRange = EN_RANGE_RE.exec(rest)
  const enTime = enRange ? null : EN_TIME_RE.exec(rest)
  const range = enRange || enTime ? null : RANGE_RE.exec(rest)
  if (enRange) {
    // "3-5pm": the first end takes the meridiem of the second
    startMinutes = enMinutes(enRange[1]!, enRange[2], enRange[3] ?? enRange[6]!)
    endMinutes = enMinutes(enRange[4]!, enRange[5], enRange[6]!)
    if (startMinutes != null && endMinutes != null && endMinutes <= startMinutes) startMinutes -= 12 * 60
    timeSpan = { start: enRange.index, end: enRange.index + enRange[0].length }
  } else if (enTime) {
    startMinutes = enMinutes(enTime[1]!, enTime[2], enTime[3]!)
    timeSpan = { start: enTime.index, end: enTime.index + enTime[0].length }
  } else if (range) {
    startMinutes = toMinutes(range, 1)
    endMinutes = toMinutes(range, 6)
    if (endMinutes != null && startMinutes != null && endMinutes <= startMinutes && endMinutes < 12 * 60) endMinutes += 12 * 60
    timeSpan = { start: range.index, end: range.index + range[0].length }
  } else {
    const time = TIME_RE.exec(rest)
    if (time) {
      startMinutes = toMinutes(time, 1)
      timeSpan = { start: time.index, end: time.index + time[0].length }
    }
  }

  if (!day && startMinutes == null) return null

  const title = timeSpan ? strip(rest, [timeSpan]) : rest
  const base = day ?? startOfDay(now)

  if (startMinutes == null) {
    return { title, start: base, end: addDays(base, 1), allDay: true }
  }

  const start = set(base, { hours: Math.floor(startMinutes / 60), minutes: startMinutes % 60, seconds: 0, milliseconds: 0 })
  const end = endMinutes != null && endMinutes > startMinutes
    ? addMinutes(start, endMinutes - startMinutes)
    : addMinutes(start, 60)
  return { title, start, end, allDay: false }
}
