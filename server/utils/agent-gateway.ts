// 에이전트 서버에는 인증이 없어 /api/agent 프록시가 유일한 경계다.
// 채팅이 쓰는 요청만, 본인 대화에 대해서만 넘기고, 본문은 서버가 다시 만든다.

const UUID = '[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}'
const THREAD_ROUTE = new RegExp(`^threads/(${UUID})/(.+)$`, 'i')
const CANCEL_ACTION = new RegExp(`^runs/${UUID}/cancel$`, 'i')

export interface AgentGateway {
  agentUrl: string
  assistantId: string
  userId: string
}

type Json = Record<string, unknown>

/** `claim`이면 없는 대화를 내 것으로 만든다. 이미 있으면 기존 대화가 그대로 돌아온다. */
async function ownsThread(gateway: AgentGateway, threadId: string, claim: boolean): Promise<boolean> {
  const response = claim
    ? await fetch(`${gateway.agentUrl}/threads`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ thread_id: threadId, metadata: { owner: gateway.userId }, if_exists: 'do_nothing' })
      })
    : await fetch(`${gateway.agentUrl}/threads/${threadId}`)
  if (!response.ok) return false

  const thread = await response.json() as { metadata?: { owner?: string } }
  return thread.metadata?.owner === gateway.userId
}

/** 넘겨도 되는 요청이면 에이전트에 보낼 본문을, 아니면 null을 돌려준다. */
export async function authorizeAgentRequest(
  method: string,
  path: string,
  body: Json | undefined,
  gateway: AgentGateway
): Promise<{ body?: Json } | null> {
  const [, threadId, action] = path.match(THREAD_ROUTE) ?? []
  if (!threadId || !action) return null

  const route = `${method} ${action}`

  if (route === 'POST commands') {
    // 실행을 시작하는 명령만 받는다. assistant와 userId는 브라우저 값을 쓰지 않는다.
    if (body?.method !== 'run.start') return null
    const { input, multitaskStrategy } = (body.params ?? {}) as Json
    if (!await ownsThread(gateway, threadId, true)) return null
    return {
      body: {
        id: body.id,
        method: 'run.start',
        params: {
          assistant_id: gateway.assistantId,
          input,
          multitaskStrategy,
          config: { configurable: { userId: gateway.userId } }
        }
      }
    }
  }

  if (route === 'POST stream/events') {
    return await ownsThread(gateway, threadId, true) ? { body } : null
  }

  const isRead = route === 'GET state' || route === 'GET runs' || route === 'POST history'
  const isCancel = method === 'POST' && CANCEL_ACTION.test(action)
  if (!isRead && !isCancel) return null
  if (!await ownsThread(gateway, threadId, false)) return null

  return route === 'POST history' ? { body: { limit: body?.limit, select: body?.select } } : {}
}
