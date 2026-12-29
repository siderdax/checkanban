import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { field, login } from './helpers'

const AGENT = 'http://127.0.0.1:2126'

/** 모의 로그인은 계정이 하나라, 남의 대화는 에이전트 서버에 직접 만든다. */
async function someoneElsesThread() {
  const threadId = randomUUID()
  const response = await fetch(`${AGENT}/threads`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ thread_id: threadId, metadata: { owner: 'someone-else' } })
  })
  expect(response.ok).toBe(true)
  return threadId
}

function runStart(userId: string) {
  return {
    id: 1,
    method: 'run.start',
    params: {
      assistant_id: 'kanban_agent',
      input: { messages: [{ type: 'human', content: '현황 알려줘' }] },
      config: { configurable: { userId } }
    }
  }
}

test('agent chat survives a reload', async ({ page }) => {
  await login(page)
  await page.getByRole('button', { name: '에이전트' }).click()
  await field(page, 'chat-prompt').fill('새로고침 확인')
  await field(page, 'chat-prompt').press('Enter')
  await expect(page.getByTestId('chat-messages')).toContainText('마감 지난 작업', { timeout: 30_000 })

  await page.reload()
  await page.waitForSelector('html[data-hydrated]', { state: 'attached' })
  await page.getByRole('button', { name: '에이전트' }).click()
  await expect(page.getByTestId('chat-messages')).toContainText('새로고침 확인')
})

test('agent threads of another user are out of reach', async ({ page }) => {
  await login(page)
  const thread = `/api/agent/threads/${await someoneElsesThread()}`
  const attempts = [
    page.request.post('/api/agent/threads/search', { data: {} }),
    page.request.get(thread),
    page.request.get(`${thread}/state`),
    page.request.get(`${thread}/history`),
    page.request.get(`${thread}/runs`),
    page.request.post(`${thread}/history`, { data: {} }),
    page.request.post(`${thread}/commands`, { data: runStart('someone-else') }),
    page.request.post(`${thread}/commands`, { data: { id: 1, method: 'state.get', params: {} } }),
    page.request.post(`${thread}/stream/events`, { data: { channels: ['values'] }, timeout: 3000 }),
    page.request.delete(thread)
  ]
  for (const response of await Promise.all(attempts)) {
    expect(response.status(), response.url()).toBe(404)
  }
})

test('the user id and run endpoints cannot be chosen by the browser', async ({ page }) => {
  await login(page)
  const { user } = await (await page.request.get('/api/_auth/session')).json() as { user: { id: string } }
  const run = { assistant_id: 'kanban_agent', input: { messages: [] }, config: { configurable: { userId: 'someone-else' } } }

  for (const path of ['runs/batch', 'runs/wait', 'runs/stream', 'runs/crons', 'store/items/search', 'assistants/search']) {
    const data = path === 'runs/batch' ? [run] : run
    expect((await page.request.post(`/api/agent/${path}`, { data })).status(), path).toBe(404)
  }

  const threadId = randomUUID()
  for (const method of ['input.respond', 'input.inject', 'state.fork']) {
    const response = await page.request.post(`/api/agent/threads/${threadId}/commands`, { data: { id: 1, method, params: {} } })
    expect(response.status(), method).toBe(404)
  }

  const started = await page.request.post(`/api/agent/threads/${threadId}/commands`, { data: runStart('someone-else') })
  expect(await started.json()).toMatchObject({ type: 'success' })

  const stored = await (await fetch(`${AGENT}/threads/${threadId}`)).json() as { config: { configurable: { userId: string } } }
  expect(stored.config.configurable.userId).toBe(user.id)
})
