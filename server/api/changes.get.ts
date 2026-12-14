// Server-Sent Events for an open tab. `change` says something changed, not what: the tab
// refetches what it shows through the same user-scoped APIs as before. `notice` carries what
// an outside actor did, for a toast. `?after=` picks up the notices missed while disconnected.
const HEARTBEAT_MS = 25_000 // under nginx's 60s proxy_read_timeout

export default defineEventHandler((event) => {
  const userId = getUserId(event)
  const after = getQuery(event).after
  let cursor = after === undefined ? useRepository().latestNoticeId(userId) : Number(after) || 0

  const stream = createEventStream(event)
  const send = (name: string, data: unknown = 1) => void stream.push({ event: name, data: JSON.stringify(data) })
  const sendNotices = () => {
    for (const notice of useRepository().noticesAfter(userId, cursor)) {
      cursor = notice.id
      send('notice', notice)
    }
  }
  const unsubscribe = onDatabaseChange(() => {
    send('change')
    sendNotices()
  })
  const heartbeat = setInterval(() => send('ping'), HEARTBEAT_MS)
  event.node.res.once('close', () => {
    clearInterval(heartbeat)
    unsubscribe()
  })
  send('ready', cursor) // also flushes the headers, so the browser sees the stream open
  sendNotices()
  return stream.send()
})
