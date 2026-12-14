import { diffDays } from '#shared/dates'

export function errorMessage(error: unknown): string {
  if (!error) return ''
  const value = error as { data?: { statusMessage?: string, message?: string }, statusMessage?: string, message?: string }
  return value.data?.statusMessage || value.data?.message || value.statusMessage || value.message || String(error)
}

export function relativeTime(iso: string): string {
  const seconds = Math.round((Date.now() - Date.parse(iso)) / 1000)
  if (seconds < 60) return tr('time.justNow')
  if (seconds < 3600) return tr('time.minutesAgo', { n: Math.floor(seconds / 60) })
  if (seconds < 86_400) return tr('time.hoursAgo', { n: Math.floor(seconds / 3600) })
  if (seconds < 86_400 * 30) return tr('time.daysAgo', { n: Math.floor(seconds / 86_400) })
  return new Date(iso).toLocaleDateString(intlLocale())
}

export function timeOfDay(iso: string): string {
  return new Date(iso).toLocaleTimeString(intlLocale(), { hour: '2-digit', minute: '2-digit', hour12: false })
}

/** Due label + tone relative to today. */
export function dueInfo(due: string | null, today: string, done = false) {
  if (!due) return null
  const days = diffDays(today, due)
  const label = days === 0 ? tr('common.today') : days === 1 ? tr('common.tomorrow') : days === -1 ? tr('common.yesterday') : dayShort(due)
  const tone = done ? 'muted' : days < 0 ? 'overdue' : days <= 2 ? 'soon' : 'normal'
  return { label, tone, days }
}
