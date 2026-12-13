// Minimal OpenAI-compatible mock for agent tests: first turn calls `board_overview`, then answers from the tool result.
// Supports both JSON and SSE streaming responses.  PORT env (default 4110).
import { createServer } from 'node:http'

let counter = 0

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = ''
    req.on('data', chunk => { data += chunk })
    req.on('end', () => { try { resolve(JSON.parse(data || '{}')) } catch (error) { reject(error) } })
    req.on('error', reject)
  })
}

function reply(messages) {
  const last = messages.at(-1)
  if (last?.role === 'tool') {
    let text = '확인했습니다.'
    try {
      const data = JSON.parse(typeof last.content === 'string' ? last.content : last.content?.[0]?.text ?? '{}')
      text = `마감 지난 작업 ${data.overdue ?? '?'}개, 진행 중 ${data.openTasks?.length ?? '?'}개입니다.`
    } catch {}
    return { content: text }
  }
  return { tool: { id: `call_${++counter}`, name: 'board_overview', args: {} } }
}

createServer(async (req, res) => {
  if (req.url?.endsWith('/ok') || req.url?.endsWith('/models')) {
    res.writeHead(200, { 'content-type': 'application/json' })
    return res.end(JSON.stringify({ ok: true, data: [{ id: 'mock' }] }))
  }
  if (!req.url?.endsWith('/chat/completions')) {
    res.writeHead(404)
    return res.end()
  }
  const body = await readBody(req)
  const out = reply(body.messages ?? [])
  const id = `chatcmpl-${++counter}`
  const created = Math.floor(Date.now() / 1000)
  const message = out.tool
    ? { role: 'assistant', content: null, tool_calls: [{ id: out.tool.id, type: 'function', function: { name: out.tool.name, arguments: JSON.stringify(out.tool.args) } }] }
    : { role: 'assistant', content: out.content }
  const finish = out.tool ? 'tool_calls' : 'stop'

  if (!body.stream) {
    res.writeHead(200, { 'content-type': 'application/json' })
    return res.end(JSON.stringify({ id, object: 'chat.completion', created, model: body.model, choices: [{ index: 0, message, finish_reason: finish }], usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 } }))
  }

  res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' })
  const send = (delta, finishReason = null) => res.write(`data: ${JSON.stringify({ id, object: 'chat.completion.chunk', created, model: body.model, choices: [{ index: 0, delta, finish_reason: finishReason }] })}\n\n`)
  if (out.tool) {
    send({ role: 'assistant', content: null, tool_calls: [{ index: 0, id: out.tool.id, type: 'function', function: { name: out.tool.name, arguments: '' } }] })
    send({ tool_calls: [{ index: 0, function: { arguments: JSON.stringify(out.tool.args) } }] })
  } else {
    send({ role: 'assistant', content: '' })
    for (const piece of out.content.match(/.{1,8}/gu) ?? []) send({ content: piece })
  }
  send({}, finish)
  res.write('data: [DONE]\n\n')
  res.end()
}).listen(Number(process.env.PORT || 4110), '127.0.0.1')
