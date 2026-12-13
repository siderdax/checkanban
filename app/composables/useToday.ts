import { dayKey } from '#shared/dates'

export function useTimezone() {
  return String(useRuntimeConfig().public.timezone)
}

/** Today's YYYY-MM-DD in the app time zone; ticks every minute so the board rolls over at midnight. */
export function useToday() {
  const timezone = useTimezone()
  const today = useState('today', () => dayKey(new Date(), timezone))
  if (import.meta.client) {
    const { pause } = useIntervalFn(() => {
      const next = dayKey(new Date(), timezone)
      if (next !== today.value) today.value = next
    }, 60_000)
    onScopeDispose(pause)
  }
  return today
}
