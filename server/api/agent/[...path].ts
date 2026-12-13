// Authenticated proxy to the LangGraph agent server. The browser never talks to the agent directly,
// and the user id is injected server-side so agent tools are always scoped to the session user.
type Json = Record<string, any>

function withUser(config: Json | undefined, userId: string): Json {
  return { ...(config ?? {}), configurable: { ...(config?.configurable ?? {}), userId } }
}

/** Returns the rewritten body, or null when the request starts no run. */
function injectUser(path: string, body: Json, userId: string): Json | null {
  // Legacy run endpoints: /runs, /runs/stream, /runs/wait, /threads/{id}/runs[/stream|/wait]
  if (/(^|\/)runs(\/stream|\/wait)?$/.test(path)) {
    return { ...body, config: withUser(body.config, userId) }
  }
  // Streaming protocol (@langchain/vue useStream): POST /threads/{id}/commands { method: 'run.start', params }
  if (/(^|\/)commands$/.test(path)) {
    const commands = Array.isArray(body) ? body : [body]
    const rewritten = commands.map(command => command?.method === 'run.start'
      ? { ...command, params: { ...(command.params ?? {}), config: withUser(command.params?.config, userId) } }
      : command)
    return Array.isArray(body) ? rewritten as unknown as Json : rewritten[0]
  }
  return null
}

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

  const target = `${base}/${path}${getRequestURL(event).search}`
  if (event.method === 'POST') {
    const body = await readBody(event).catch(() => null) as Json | null
    const rewritten = body && typeof body === 'object' ? injectUser(path, body, userId) : null
    if (rewritten) {
      const headers = getProxyRequestHeaders(event)
      delete headers['content-length']
      headers['content-type'] = 'application/json'
      return sendProxy(event, target, { fetchOptions: { method: 'POST', body: JSON.stringify(rewritten), headers } })
    }
    if (body !== null) {
      const headers = getProxyRequestHeaders(event)
      delete headers['content-length']
      headers['content-type'] = 'application/json'
      return sendProxy(event, target, { fetchOptions: { method: 'POST', body: JSON.stringify(body), headers } })
    }
  }
  return proxyRequest(event, target)
})
