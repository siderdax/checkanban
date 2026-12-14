import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { dayKey } from '../../shared/dates'
import { createTask, field, login } from './helpers'

const today = () => dayKey(new Date(), 'Asia/Seoul')

/** An outside agent for the signed-in account: what Hermes does over MCP */
async function agent(page: Page, request: APIRequestContext) {
  const { token } = await page.evaluate(() => fetch('/api/tokens', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'live' })
  }).then(r => r.json()))
  return async (name: string, args: object = {}) => {
    const response = await request.post('/mcp', {
      headers: { authorization: `Bearer ${token}` },
      data: { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }
    })
    const { result } = await response.json()
    expect(result.isError, result.content[0].text).toBe(false)
    return JSON.parse(result.content[0].text)
  }
}

/** The API reads the page makes from now on, not counting the change stream itself */
function reads(page: Page) {
  const seen: string[] = []
  page.on('request', (request) => {
    const { pathname } = new URL(request.url())
    if (pathname.startsWith('/api/') && pathname !== '/api/changes' && request.method() === 'GET') seen.push(pathname)
  })
  return seen
}

test('live: changes made outside show up on the board without a reload, and quiet stays quiet', async ({ page, request }) => {
  // Only what happens once the stream is open gets announced
  const connected = page.waitForResponse(response => response.url().endsWith('/api/changes'))
  await login(page)
  await connected
  const call = await agent(page, request)
  const title = `라이브 ${Date.now()}`

  const task = await call('create_task', { title })
  await expect(page.getByTestId('cell-todo').getByTestId('task-card').filter({ hasText: title })).toBeVisible()
  const toast = (text: string) => page.locator('li[data-state="open"]').filter({ hasText: title }).filter({ hasText: text })
  await expect(toast('새 작업')).toBeVisible()
  await call('update_task', { id: task.id, status: 'review' })
  await expect(page.getByTestId('cell-review').getByTestId('task-card').filter({ hasText: title })).toBeVisible()
  // The toast opens the task
  await toast('리뷰 중').click()
  await expect(page.getByTestId('task-detail')).toBeVisible()
  // What the person does in the browser is not announced
  await page.getByTestId('task-detail').getByTestId('status-done').click()
  await page.waitForTimeout(2500)
  await expect(toast('완료')).toHaveCount(0)
  await page.keyboard.press('Escape')

  // Nothing changes, nothing is fetched: not even when the agent only reads
  await page.waitForTimeout(3000)
  const seen = reads(page)
  await call('board_overview')
  await page.waitForTimeout(3500)
  expect(seen).toEqual([])
})

test('live: an open task window is left alone, and a held pointer delays the refresh', async ({ page, request }) => {
  await login(page)
  const call = await agent(page, request)
  const stamp = Date.now()
  const title = `내 작업 ${stamp}`
  await createTask(page, title)
  const [{ id }] = await call('search_tasks', { query: title }).then(found => found.tasks ?? found)

  await page.getByTestId('task-card').filter({ hasText: title }).click()
  const detail = page.getByTestId('task-detail')
  await expect(field(detail, 'task-title')).toHaveValue(title)
  await page.waitForTimeout(1200)

  const outside = `바깥에서 바꾼 제목 ${stamp}`
  await call('update_task', { id, title: outside, summary: '바깥 요약' })
  // The board behind catches up, the window keeps what it showed
  await expect(page.getByTestId('task-card').filter({ hasText: outside })).toBeVisible()
  await expect(field(detail, 'task-title')).toHaveValue(title)

  // Saving another field and leaving the untouched title must not bring the old title back
  await detail.getByTestId('status-doing').click()
  await field(detail, 'task-title').focus()
  await field(detail, 'task-title').blur()
  await page.waitForTimeout(800)
  expect((await call('get_task', { id })).title).toBe(outside)

  // What the person types is what stays
  await field(detail, 'task-summary').fill('내 요약')
  await expect.poll(async () => (await call('get_task', { id })).summary).toBe('내 요약')
  await page.keyboard.press('Escape')
  await expect(detail).toBeHidden()

  // Holding the pointer (any drag) keeps the screen still until it is let go
  await page.waitForTimeout(2500)
  const box = (await page.getByTestId('cell-review').first().boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height - 4)
  await page.mouse.down()
  const seen = reads(page)
  const later = `드래그 중에 생긴 작업 ${stamp}`
  await call('create_task', { title: later })
  await page.waitForTimeout(3000)
  expect(seen).toEqual([])
  await page.mouse.up()
  await expect(page.getByTestId('task-card').filter({ hasText: later })).toBeVisible()
})

test('live: the calendar follows, but not under an open event form', async ({ page, request }) => {
  await login(page)
  const call = await agent(page, request)
  const stamp = Date.now()
  await page.goto(`/calendar/month/${today()}`)
  // The calendar is all fixed panels, so <html> has no height for Playwright to call visible
  await page.waitForSelector('html[data-hydrated]', { state: 'attached' })
  await page.waitForLoadState('load')

  const project = `라이브프로젝트${stamp}`
  const title = `바깥 일정 ${stamp}`
  await call('create_project', { name: project })
  const event = await call('create_event', { title, date: today(), project })
  await expect(page.getByText(title).first()).toBeVisible()
  await expect(page.getByText(project).first()).toBeVisible()

  await page.getByText(title).first().click()
  const input = page.locator(`input[value="${title}"], textarea`).first()
  await expect(input).toBeVisible()
  await page.waitForTimeout(1200)
  const renamed = `이름 바뀐 일정 ${stamp}`
  await call('update_event', { id: event.id, title: renamed })
  await page.waitForTimeout(3000)
  await expect(page.getByText(renamed)).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(page.getByText(renamed).first()).toBeVisible()
})
