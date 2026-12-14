import type { H3Event } from 'h3'

const PUBLIC_API = ['/api/health', '/api/auth/', '/api/_auth/']

/** Plain JSON 401 — throwing would let Nuxt render the HTML error page for browser-like clients. */
function deny(event: H3Event, message: string) {
  setResponseStatus(event, 401)
  setHeader(event, 'www-authenticate', 'Bearer')
  return { error: true, statusCode: 401, statusMessage: message }
}

export default defineEventHandler(async (event) => {
  const path = event.path.split('?')[0]!
  const isApi = path.startsWith('/api/')
  const isMcp = path === '/mcp'
  if (!isApi && !isMcp) return
  if (PUBLIC_API.some(prefix => path === prefix || path.startsWith(prefix))) return

  // Bearer tokens: for external agents (Hermes, scripts) — /api/* and /mcp.
  const header = getHeader(event, 'authorization')
  if (header?.startsWith('Bearer ')) {
    const user = useRepository().verifyToken(header.slice(7).trim())
    if (!user) return deny(event, '유효하지 않은 토큰')
    Object.assign(event.context, { userId: user.id, viaToken: true })
    return
  }
  if (isMcp) return deny(event, 'Bearer 토큰이 필요합니다.')

  const session = await getUserSession(event)
  if (!session.user) return deny(event, '로그인이 필요합니다.')
  ;(event.context as { userId?: string }).userId = session.user.id
})
