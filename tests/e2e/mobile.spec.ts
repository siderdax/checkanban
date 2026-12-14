import { expect, test } from '@playwright/test'
import { createTask, login } from './helpers'

test('mobile: statuses stack on the board, the list shows three lines per task', async ({ page }) => {
  await login(page)
  const title = `모바일 ${Date.now()} 제목이 긴 작업이라도 화면 밖으로 나가지 않아야 합니다`
  await createTask(page, title)
  await page.request.post('/api/tasks', { data: { title: `${title} 2`, status: 'doing', progress: 60, dueDate: '2026-01-02', summary: '요약은 좁은 화면에서 숨김' } })
  const project = await (await page.request.post('/api/projects', { data: { name: '모바일프로젝트' } })).json()
  await page.request.post('/api/tasks', { data: { title: `${title} 3`, projectId: project.id, progress: 30, dueDate: '2026-12-31' } })
  await page.reload()
  // A narrow desktop window is not a phone: the columns stay side by side
  await page.setViewportSize({ width: 800, height: 844 })
  const left = (await page.getByTestId('cell-todo').last().boundingBox())!
  const right = (await page.getByTestId('cell-doing').last().boundingBox())!
  expect(right.y).toBe(left.y)
  expect(right.x).toBeGreaterThan(left.x + left.width)

  await page.setViewportSize({ width: 799, height: 844 })
  expect((await page.getByTestId('cell-doing').last().boundingBox())!.x).toBe((await page.getByTestId('cell-todo').last().boundingBox())!.x)

  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(800)

  const todo = (await page.getByTestId('cell-todo').last().boundingBox())!
  const doing = (await page.getByTestId('cell-doing').last().boundingBox())!
  expect(doing.y).toBeGreaterThan(todo.y + todo.height - 1)
  expect(doing.x).toBe(todo.x)
  expect(todo.x + todo.width).toBeLessThanOrEqual(390)
  // A card can be dragged down into the next status, inside a lane only this test uses
  const cell = (status: string) => page.locator(`[data-cell="${project.id}|${status}"]`)
  const card = cell('todo').getByTestId('task-card')
  await cell('todo').evaluate(el => el.scrollIntoView({ block: 'start' }))
  const from = (await card.boundingBox())!
  const to = (await cell('doing').boundingBox())!
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
  await page.mouse.down()
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 15 })
  await page.mouse.up()
  await expect(cell('doing').getByTestId('task-card')).toContainText(`${title} 3`)
  await expect.poll(async () => (await (await page.request.get('/api/tasks', { params: { projectId: project.id } })).json())
    .map((task: { status: string }) => task.status)).toEqual(['doing'])

  await page.goto('/tasks')
  const row = page.getByTestId('tasks-table').locator('tbody tr').filter({ hasText: `${title} 3` })
  await expect(row).toContainText('모바일프로젝트')
  await expect(row).toContainText('30%')
  await expect(row).not.toContainText('요약은')
  await expect(row.locator('td:visible')).toHaveCount(1)
  // Nothing to scroll sideways
  const overflow = await page.getByTestId('tasks-table').evaluate(el => el.scrollWidth - el.clientWidth)
  expect(overflow).toBeLessThanOrEqual(0)
})

test('the agent button floats at the bottom right, clear of toasts, and opens the chat', async ({ page }) => {
  await login(page)
  for (const size of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(size)
    const button = page.getByTestId('chat-fab')
    const box = (await button.boundingBox())!
    expect(size.width - (box.x + box.width)).toBe(24)
    expect(size.height - (box.y + box.height)).toBe(24)
  }
  await page.setViewportSize({ width: 1440, height: 900 })
  await createTask(page, `버튼 ${Date.now()}`)
  await page.waitForTimeout(800) // it slides in
  const toast = (await page.locator('li[data-state="open"]').first().boundingBox())!
  expect(toast.y + toast.height).toBeLessThanOrEqual((await page.getByTestId('chat-fab').boundingBox())!.y)
  await page.screenshot({ path: 'test-results/agent-button.png' })

  await page.getByTestId('chat-fab').click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await expect(page.getByTestId('chat-fab')).toBeHidden()
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('chat-fab')).toBeVisible()
})
