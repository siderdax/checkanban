import { dayKey, reportDay } from '#shared/dates'

export function useTimezone() {
  return String(useRuntimeConfig().public.timezone)
}

/** A day computed from the clock, checked every minute so open pages roll over */
function useClockDay(key: string, compute: () => string) {
  const day = useState(key, compute)
  if (import.meta.client) {
    const { pause } = useIntervalFn(() => {
      const next = compute()
      if (next !== day.value) day.value = next
    }, 60_000)
    onScopeDispose(pause)
  }
  return day
}

/** Today's YYYY-MM-DD in the app time zone (calendar, due dates) */
export function useToday() {
  const timezone = useTimezone()
  return useClockDay('today', () => dayKey(new Date(), timezone))
}

/** The report day work counts for right now: tomorrow's from 16:00 (daily, weekly, worklogs) */
export function useReportDay() {
  const timezone = useTimezone()
  return useClockDay('report-day', () => reportDay(new Date(), timezone))
}
