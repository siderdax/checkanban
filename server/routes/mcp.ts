/**
 * Minimal stateless MCP server (Streamable HTTP transport, JSON responses).
 * Auth: `Authorization: Bearer <API token>` (create one in 설정). Lets Hermes or any MCP client
 * manage this kanban with the same tools as the in-app agent.
 */
import { z } from 'zod'
import { ops, runOp } from '../lib/ops'

const PROTOCOL_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05']

interface JsonRpcRequest {
  jsonrpc: '2.0'
  id?: string | number | null
  method: string
  params?: Record<string, unknown>
}

function result(id: JsonRpcRequest['id'], value: unknown) {
  return { jsonrpc: '2.0', id: id ?? null, result: value }
}

function failure(id: JsonRpcRequest['id'], code: number, message: string) {
  return { jsonrpc: '2.0', id: id ?? null, error: { code, message } }
}

const toolList = ops.map(op => {
  const { $schema: _ignored, ...inputSchema } = z.toJSONSchema(op.schema, { io: 'input' }) as Record<string, unknown>
  return {
    name: op.name,
    description: op.description,
    inputSchema,
    annotations: { readOnlyHint: Boolean(op.readOnly) }
  }
})

function handle(request: JsonRpcRequest, userId: string) {
  switch (request.method) {
    case 'initialize': {
      const requested = String(request.params?.protocolVersion ?? '')
      return result(request.id, {
        protocolVersion: PROTOCOL_VERSIONS.includes(requested) ? requested : PROTOCOL_VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'checkanban', version: '0.1.0' },
        instructions: '업무 칸반. 작업(카드)·작업 일지·일별/주간(지난주 금~이번 주 목) 리포트를 다룬다. 수정 전 search_tasks로 ID를 확인한다.'
      })
    }
    case 'ping':
      return result(request.id, {})
    case 'tools/list':
      return result(request.id, { tools: toolList })
    case 'tools/call': {
      const name = String(request.params?.name ?? '')
      try {
        const text = runOp(useRepository(), userId, name, request.params?.arguments ?? {})
        return result(request.id, { content: [{ type: 'text', text }], isError: false })
      } catch (error) {
        const message = error instanceof z.ZodError
          ? error.issues.map(issue => `${issue.path.join('.')}: ${issue.message}`).join('; ')
          : error instanceof Error ? error.message : String(error)
        return result(request.id, { content: [{ type: 'text', text: message }], isError: true })
      }
    }
    default:
      return failure(request.id, -32601, `Method not found: ${request.method}`)
  }
}

export default defineEventHandler(async (event) => {
  if (event.method === 'GET' || event.method === 'DELETE') {
    setResponseStatus(event, 405)
    setHeader(event, 'allow', 'POST')
    return ''
  }
  if (event.method !== 'POST') throw createError({ statusCode: 405 })

  const userId = getUserId(event)
  const payload = await readBody(event).catch(() => null) as JsonRpcRequest | JsonRpcRequest[] | null
  if (!payload) return failure(null, -32700, 'Parse error')

  const requests = Array.isArray(payload) ? payload : [payload]
  const responses = requests
    .filter(request => request.id !== undefined && request.id !== null)
    .map(request => handle(request, userId))

  if (!responses.length) {
    // Only notifications (e.g. notifications/initialized)
    setResponseStatus(event, 202)
    return ''
  }
  setHeader(event, 'content-type', 'application/json')
  return Array.isArray(payload) ? responses : responses[0]
})
