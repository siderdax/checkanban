import type { Notice } from '#shared/types'

// Changes made elsewhere (MCP, the agent, another tab) show up without a reload.
// An open form and a drag come first: the refresh waits for them, and a task's own
// window is never refetched, so what is saved last is what the person typed.

const SETTLE_MS = 300 // gathers a burst of changes
const RELEASE_MS = 800 // after a drag or a form: lets its own save land first
const RETRY_MS = 5000

/** For a form that must not have the screen change under it: holds refreshes while mounted */
export function useLiveHold() {
  const holds = useState('live-hold', () => 0)
  onMounted(() => holds.value++)
  onUnmounted(() => holds.value--)
}

export function useLiveRefresh() {
  if (import.meta.server) return

  const { refreshAll } = useTaskActions()
  const notify = useNoticeToasts()
  const holds = useState('live-hold', () => 0)
  const pointerDown = ref(false)
  const busy = computed(() => pointerDown.value || holds.value > 0)
  const visibility = useDocumentVisibility()

  let source: EventSource | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  let retry: ReturnType<typeof setTimeout> | undefined
  let stale = false
  let connected = false
  let cursor: number | undefined // last notice seen

  function apply() {
    if (!stale || busy.value) return
    stale = false
    refreshAll()
  }

  function schedule(delay: number) {
    stale = true
    clearTimeout(timer)
    timer = setTimeout(apply, delay)
  }

  // Every drag starts with a held pointer: cards, calendar events, resize, drawing
  useEventListener('pointerdown', () => { pointerDown.value = true }, { capture: true })
  useEventListener(['pointerup', 'pointercancel'], () => { pointerDown.value = false }, { capture: true })
  useEventListener('blur', () => { pointerDown.value = false })
  watch(busy, (value) => {
    if (!value && stale) schedule(RELEASE_MS)
  })

  function disconnect() {
    clearTimeout(retry)
    source?.close()
    source = undefined
  }

  function connect() {
    disconnect()
    source = new EventSource(cursor === undefined ? '/api/changes' : `/api/changes?after=${cursor}`)
    // Sent on every connection: after the first one, something may have been missed
    source.addEventListener('ready', (event) => {
      cursor ??= Number(event.data)
      if (connected) schedule(SETTLE_MS)
      connected = true
    })
    source.addEventListener('change', () => schedule(SETTLE_MS))
    source.addEventListener('notice', (event) => {
      const notice = JSON.parse(event.data) as Notice
      if (notice.id <= (cursor ?? 0)) return // the browser's own reconnect repeats the first URL
      cursor = notice.id
      notify(notice)
    })
    source.onerror = () => {
      // The browser retries a dropped connection itself, but gives up on an error status (a redeploy's 502)
      if (source?.readyState === EventSource.CLOSED) retry = setTimeout(connect, RETRY_MS)
    }
  }

  // A hidden tab holds no connection and catches up when it is looked at again
  watch(visibility, value => value === 'hidden' ? disconnect() : connect())
  onMounted(() => {
    if (visibility.value !== 'hidden') connect()
  })
  tryOnScopeDispose(() => {
    clearTimeout(timer)
    disconnect()
  })
}
