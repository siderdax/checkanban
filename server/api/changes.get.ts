// Server-Sent Events: tells an open tab that something changed, not what. The tab
// refetches what it shows, through the same user-scoped APIs as before.
const HEARTBEAT_MS = 25_000 // under nginx's 60s proxy_read_timeout

export default defineEventHandler((event) => {
  getUserId(event)
  const stream = createEventStream(event)
  const send = (name: string) => void stream.push({ event: name, data: '1' })
  const unsubscribe = onDatabaseChange(() => send('change'))
  const heartbeat = setInterval(() => send('ping'), HEARTBEAT_MS)
  event.node.res.once('close', () => {
    clearInterval(heartbeat)
    unsubscribe()
  })
  send('ready') // also flushes the headers, so the browser sees the stream open
  return stream.send()
})
