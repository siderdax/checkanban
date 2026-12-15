import { expect, test } from '@playwright/test'
import { addDays, reportDay, weekday } from '../../shared/dates'
import { createTask, field, login } from './helpers'

const today = () => reportDay(new Date(), 'Asia/Seoul')
/** Fri/Sat/Sun belong to the report that ends next Thursday. */
const reportAnchorFor = (day: string) => [5, 6, 0].includes(weekday(day)) ? addDays(day, (8 - weekday(day)) % 7 || 1) : day

test('mock login gates the app', async ({ page }) => {
  // The report week containing today (weeks run Fri → Thu; weekends roll into the next report).
  await page.goto(`/weekly?date=${reportAnchorFor(today())}`)
  await expect(page).toHaveURL(/\/login\?redirect=/)
  await page.waitForSelector('html[data-hydrated]')
  await page.getByTestId('mock-login').click()
  await expect(page).toHaveURL(/\/weekly/)
})

test('create a task, edit it in the peek, log work, see it in daily and weekly', async ({ page }) => {
  await login(page)
  const title = `E2E 작업 ${Date.now()}`
  await createTask(page, title)

  // Open peek and change status
  await page.getByTestId('task-card').filter({ hasText: title }).click()
  const detail = page.getByTestId('task-detail')
  await expect(detail).toBeVisible()
  await detail.getByTestId('status-doing').click()
  await expect(page.getByTestId('cell-doing').getByTestId('task-card').filter({ hasText: title })).toBeVisible()

  // Summary autosave
  await field(detail, 'task-summary').fill('요약 내용')
  // Worklog
  await field(detail, 'worklog-input').fill('오늘 첫 구현')
  await detail.getByTestId('worklog-add').click()
  await expect(detail.getByTestId('worklogs')).toContainText('오늘 첫 구현')
  await page.waitForTimeout(900)
  await page.keyboard.press('Escape')

  await page.goto(`/daily?date=${today()}`)
  await expect(page.getByTestId('report-task').filter({ hasText: title })).toContainText('오늘 첫 구현')

  // The report week containing today (weeks run Fri → Thu; weekends roll into the next report).
  await page.goto(`/weekly?date=${reportAnchorFor(today())}`)
  await expect(page.getByTestId('report-task').filter({ hasText: title })).toContainText('오늘 첫 구현')

  await page.goto('/tasks')
  await field(page, 'table-search').fill('E2E 작업')
  await expect(page.getByTestId('tasks-table')).toContainText(title)
  await expect(page.getByTestId('tasks-table')).toContainText('요약 내용')
})

test('drag a card onto the bottom of another column', async ({ page }) => {
  await login(page)
  const title = `드래그 ${Date.now()}`
  // Two cards make the source column the tallest in the lane, so lifting one would shrink the row.
  await createTask(page, `채움 ${Date.now()}`)
  await createTask(page, title)

  const card = page.getByTestId('cell-todo').getByTestId('task-card').filter({ hasText: title })
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(300)
  const from = (await card.boundingBox())!
  const to = (await page.getByTestId('cell-review').first().boundingBox())!
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
  await page.mouse.down()
  await page.mouse.move(from.x + from.width / 2 + 12, from.y + from.height / 2 + 6, { steps: 4 })
  await page.mouse.move(to.x + to.width / 2, to.y + to.height - 8, { steps: 25 })
  await page.waitForTimeout(200)
  await page.mouse.up()

  await expect(page.getByTestId('cell-review').getByTestId('task-card').filter({ hasText: title })).toBeVisible({ timeout: 10_000 })
  expect(await page.evaluate(() => window.getSelection()?.toString() ?? '')).toBe('')
  await page.reload()
  await expect(page.getByTestId('cell-review').getByTestId('task-card').filter({ hasText: title })).toBeVisible()
})

test('a dropped card does not flash back while the board reloads', async ({ page }) => {
  await login(page)
  const title = `깜빡임 ${Date.now()}`
  await createTask(page, title)
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(300)
  // The task list answers after the project list, as a long one does
  await page.route(/\/api\/tasks\?/, async (route) => {
    await new Promise(resolve => setTimeout(resolve, 500))
    await route.continue()
  })

  const card = page.getByTestId('cell-todo').getByTestId('task-card').filter({ hasText: title })
  const from = (await card.boundingBox())!
  const to = (await page.getByTestId('cell-review').first().boundingBox())!
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
  await page.mouse.down()
  await page.mouse.move(from.x + from.width / 2 + 12, from.y + from.height / 2 + 6, { steps: 4 })
  await page.mouse.move(to.x + to.width / 2, to.y + to.height - 8, { steps: 25 })
  await page.waitForTimeout(200)

  // Every frame painted after the drop: is the card back where it came from?
  await page.evaluate((title) => {
    const state = window as unknown as { flashes: number, dropped: boolean }
    state.flashes = 0
    window.addEventListener('pointerup', () => { state.dropped = true }, { capture: true, once: true })
    const frame = () => {
      const back = [...document.querySelectorAll('[data-testid="cell-todo"] > :not(.sortable-fallback)')]
        .some(el => el.textContent?.includes(title))
      if (state.dropped && back) state.flashes++
      requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
  }, title)
  await page.mouse.up()

  await page.waitForTimeout(2500)
  await expect(page.getByTestId('cell-review').getByTestId('task-card').filter({ hasText: title })).toBeVisible()
  expect(await page.evaluate(() => (window as unknown as { flashes: number }).flashes)).toBe(0)
})

test('delete a task from the peek', async ({ page }) => {
  await login(page)
  const title = `삭제 ${Date.now()}`
  await createTask(page, title)
  await page.getByTestId('task-card').filter({ hasText: title }).click()
  await page.getByTestId('peek-delete').click()
  await page.getByTestId('confirm-delete').click()
  await expect(page.getByTestId('task-card').filter({ hasText: title })).toHaveCount(0)
})

test('agent answers using kanban tools', async ({ page }) => {
  await login(page)
  await page.getByRole('button', { name: '에이전트' }).click()
  const prompt = field(page, 'chat-prompt')
  await prompt.fill('현황 알려줘')
  await prompt.press('Enter')
  await expect(page.getByTestId('chat-messages')).toContainText('마감 지난 작업', { timeout: 30_000 })
})

test('MCP endpoint lists tools with a bearer token', async ({ page, playwright }) => {
  const request = await playwright.request.newContext({ baseURL: 'http://127.0.0.1:3311' })
  await login(page)
  const { token } = await page.evaluate(() => fetch('/api/tokens', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'e2e' })
  }).then(r => r.json()))
  const response = await request.post('/mcp', {
    headers: { authorization: `Bearer ${token}` },
    data: { jsonrpc: '2.0', id: 1, method: 'tools/list' }
  })
  const body = await response.json()
  expect(body.result.tools.map((t: { name: string }) => t.name)).toContain('weekly_report')
  expect(body.result.tools.map((t: { name: string }) => t.name)).toEqual(expect.arrayContaining(['create_event', 'update_project']))

  // A tool call end to end: an event made over MCP shows up in the same account's list
  const call = async (name: string, args: object) => (await (await request.post('/mcp', {
    headers: { authorization: `Bearer ${token}` },
    data: { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name, arguments: args } }
  })).json()).result
  const created = await call('create_event', { title: 'MCP 일정', date: '2031-03-04', startTime: '09:00' })
  expect(created.isError).toBe(false)
  const listed = JSON.parse((await call('list_events', { start: '2031-03-04', end: '2031-03-04' })).content[0].text)
  expect(listed.map((event: { title: string }) => event.title)).toContain('MCP 일정')
  expect((await request.post('/mcp', { data: { jsonrpc: '2.0', id: 1, method: 'tools/list' } })).status()).toBe(401)
})

test('language switch: English, persisted across reloads', async ({ page }) => {
  await page.goto('/login')
  await expect(page.getByTestId('mock-login')).toHaveText('로그인')
  await page.getByTestId('language-switcher').click()
  await page.getByRole('menuitem', { name: '자동' }).waitFor()
  await page.getByRole('menuitem', { name: 'English' }).click()
  await expect(page.getByTestId('mock-login')).toHaveText('Log in')
  await page.reload()
  await expect(page.getByTestId('mock-login')).toHaveText('Log in')
  await page.getByTestId('mock-login').click()
  await expect(page.getByRole('link', { name: 'Board' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Calendar' })).toBeVisible()
})

test('language: auto follows the browser, an explicit choice overrides it', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'en-US' })
  const page = await context.newPage()
  await page.goto('/login')
  await expect(page.getByTestId('mock-login')).toHaveText('Log in')

  await page.getByTestId('mock-login').click()
  await page.goto('/settings')
  await page.getByTestId('language-ko').click()
  await expect(page.getByRole('link', { name: '보드' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('link', { name: '보드' })).toBeVisible()

  await page.getByTestId('language-auto').click()
  await expect(page.getByRole('link', { name: 'Board' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('link', { name: 'Board' })).toBeVisible()
  await context.close()
})
