import { diffDays, shortDay } from '#shared/dates'

export function errorMessage(error: unknown): string {
  if (!error) return ''
  const value = error as { data?: { statusMessage?: string, message?: string }, statusMessage?: string, message?: string }
  return value.data?.statusMessage || value.data?.message || value.statusMessage || value.message || String(error)
}

export function relativeTime(iso: string): string {
  const seconds = Math.round((Date.now() - Date.parse(iso)) / 1000)
  if (seconds < 60) return '방금'
  if (seconds < 3600) return `${Math.floor(seconds / 60)}분 전`
  if (seconds < 86_400) return `${Math.floor(seconds / 3600)}시간 전`
  if (seconds < 86_400 * 30) return `${Math.floor(seconds / 86_400)}일 전`
  return new Date(iso).toLocaleDateString('ko-KR')
}

export function timeOfDay(iso: string): string {
  return new Date(iso).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', hour12: false })
}

/** Due label + tone relative to today. */
export function dueInfo(due: string | null, today: string, done = false) {
  if (!due) return null
  const days = diffDays(today, due)
  const label = days === 0 ? '오늘' : days === 1 ? '내일' : days === -1 ? '어제' : shortDay(due)
  const tone = done ? 'muted' : days < 0 ? 'overdue' : days <= 2 ? 'soon' : 'normal'
  return { label, tone, days }
}
