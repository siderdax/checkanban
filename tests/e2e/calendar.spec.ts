import { expect, test, type Page } from '@playwright/test'
import { addDays, dayKey } from '../../shared/dates'
import { field, login } from './helpers'

const today = () => dayKey(new Date(), 'Asia/Seoul')

async function api<T>(page: Page, method: 'get' | 'post', url: string, data?: object): Promise<T> {
  const response = await page.request[method](url, data ? { data } : undefined)
  expect(response.ok()).toBe(true)
  return response.json()
}

/** Press on `from`, travel, release over the day cell `to` (pointer drag, not native DnD). */
async function dragTo(page: Page, from: { x: number, y: number }, day: string) {
  const cell = (await page.locator(`[data-day="${day}"]`).boundingBox())!
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x + 8, from.y + 4, { steps: 3 })
  await page.mouse.move(cell.x + cell.width / 2, cell.y + cell.height - 12, { steps: 15 })
  await page.mouse.up()
}

test('calendar: created → due bar, drag to reschedule, schedule an undated task, double-click to add', async ({ page }) => {
  await login(page)
  const due = addDays(today(), 2)
  const stamp = Date.now()
  const scheduled = await api<{ id: string }>(page, 'post', '/api/tasks', { title: `일정 ${stamp}`, dueDate: due })
  const undated = await api<{ id: string }>(page, 'post', '/api/tasks', { title: `미정 ${stamp}` })

  await page.goto(`/calendar?view=month&date=${due}`)
  await page.waitForSelector('html[data-hydrated]', { state: 'attached' })

  // The bar starts on the creation day (today) and ends on the due day
  const row = page.locator(`[data-week]:has([data-day="${due}"])`)
  const bar = row.getByTestId('calendar-bar').filter({ hasText: `일정 ${stamp}` })
  await expect(bar).toBeVisible()

  // Drag the bar's due end one day later
  const box = (await bar.boundingBox())!
  const dueCell = (await page.locator(`[data-day="${due}"]`).boundingBox())!
  await dragTo(page, { x: dueCell.x + dueCell.width / 2, y: box.y + box.height / 2 }, addDays(due, 1))
  await expect.poll(async () => (await api<{ dueDate: string }>(page, 'get', `/api/tasks/${scheduled.id}`)).dueDate).toBe(addDays(due, 1))
  expect(await page.evaluate(() => window.getSelection()?.toString() ?? '')).toBe('')

  // Drag an undated task from the side list onto a day
  const item = page.getByTestId('calendar-undated').getByTestId('calendar-bar').filter({ hasText: `미정 ${stamp}` })
  const itemBox = (await item.boundingBox())!
  await dragTo(page, { x: itemBox.x + itemBox.width / 2, y: itemBox.y + itemBox.height / 2 }, due)
  await expect.poll(async () => (await api<{ dueDate: string }>(page, 'get', `/api/tasks/${undated.id}`)).dueDate).toBe(due)
  await expect(page.getByTestId('calendar-undated').getByText(`미정 ${stamp}`)).toHaveCount(0)

  // Click opens the task peek
  await row.getByTestId('calendar-bar').filter({ hasText: `미정 ${stamp}` }).click()
  await expect(field(page, 'task-title')).toHaveValue(`미정 ${stamp}`)
  await page.keyboard.press('Escape')
  await expect(field(page, 'task-title')).toHaveCount(0)
  // The dialog layer blocks pointer events on <body> until it has fully closed
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).pointerEvents)).not.toBe('none')

  // Double-click an empty day → new task due that day
  const target = addDays(due, 3)
  const cell = (await page.locator(`[data-day="${target}"]`).boundingBox())!
  await page.mouse.dblclick(cell.x + cell.width / 2, cell.y + cell.height - 6)
  await page.getByTestId('new-task-title').fill(`더블클릭 ${stamp}`)
  await page.getByTestId('new-task-submit').click()
  const created = await api<{ title: string, dueDate: string }[]>(page, 'get', `/api/tasks?q=${encodeURIComponent(`더블클릭 ${stamp}`)}`)
  expect(created[0]?.dueDate).toBe(target)
})

test('calendar day view lists tasks due or running that day', async ({ page }) => {
  await login(page)
  const due = addDays(today(), 1)
  const stamp = Date.now()
  await api(page, 'post', '/api/tasks', { title: `하루 ${stamp}`, dueDate: due })
  await page.goto(`/calendar?view=day&date=${today()}`)
  await expect(page.getByTestId('day-task').filter({ hasText: `하루 ${stamp}` })).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await expect(page).toHaveURL(new RegExp(`date=${due}`))
  await expect(page.getByTestId('day-task').filter({ hasText: `하루 ${stamp}` })).toContainText('D-day')
})
