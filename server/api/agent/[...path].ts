// Authenticated proxy to the LangGraph agent server. The browser never talks to the agent directly;
// server/utils/agent-gateway.ts decides what gets through and injects the session user id.
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event)
  const userId = getUserId(event)
  const path = getRouterParam(event, 'path') ?? ''
  const base = String(config.agentUrl).replace(/\/$/, '')

  try {
    const health = await fetch(`${base}/ok`, { signal: AbortSignal.timeout(1000) })
    if (!health.ok) throw new Error('agent unhealthy')
  } catch {
    throw createError({ statusCode: 503, statusMessage: '에이전트 서버가 꺼져 있습니다.' })
  }

  const body = event.method === 'POST' ? await readBody(event).catch(() => undefined) : undefined
  const allowed = await authorizeAgentRequest(event.method, path, body, {
    agentUrl: base,
    assistantId: 'kanban_agent',
    userId
  })
  if (!allowed) throw createError({ statusCode: 404, statusMessage: 'Not found' })

  // Browser headers stay here: the agent server copies x-* headers into the run config.
  const headers: Record<string, string> = { accept: getRequestHeader(event, 'accept') ?? 'application/json' }
  if (allowed.body) headers['content-type'] = 'application/json'

  return sendProxy(event, `${base}/${path}${getRequestURL(event).search}`, {
    fetchOptions: { method: event.method, headers, body: allowed.body && JSON.stringify(allowed.body) }
  })
})
