import { expect, test, type Page } from '@playwright/test'
import { addDays, dayKey, weekday } from '../../shared/dates'
import { field, login } from './helpers'

const today = () => dayKey(new Date(), 'Asia/Seoul')

async function api<T>(page: Page, method: 'get' | 'post', url: string, data?: object): Promise<T> {
  const response = await page.request[method](url, data ? { data } : undefined)
  expect(response.ok()).toBe(true)
  return response.json()
}

async function hydrated(page: Page) {
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(300)
}

test('calendar: a task runs from creation to due, drags to a new due day and opens the task', async ({ page }) => {
  await login(page)
  const stamp = Date.now()
  const due = addDays(today(), 2)
  const task = await api<{ id: string }>(page, 'post', '/api/tasks', { title: `일정 ${stamp}`, dueDate: due })

  await page.goto(`/calendar/month/${due}`)
  await hydrated(page)
  const chips = page.locator('[data-event]').filter({ hasText: `일정 ${stamp}` })
  await expect(chips.first()).toBeVisible()

  // Grab the bar on its due day and move it one day (back one if the due day is a Sunday)
  const target = weekday(due) === 0 ? addDays(due, -1) : addDays(due, 1)
  const from = (await page.locator(`[data-date="${due}"]`).first().boundingBox())!
  const to = (await page.locator(`[data-date="${target}"]`).first().boundingBox())!
  const bar = (await chips.last().boundingBox())!
  const y = bar.y + bar.height / 2
  await page.mouse.move(from.x + from.width / 2, y)
  await page.mouse.down()
  await page.mouse.move(from.x + from.width / 2 + 6, y, { steps: 3 })
  await page.mouse.move(to.x + to.width / 2, y, { steps: 12 })
  await page.mouse.up()
  await expect.poll(async () => (await api<{ dueDate: string }>(page, 'get', `/api/tasks/${task.id}`)).dueDate).toBe(target)
  expect(await page.evaluate(() => window.getSelection()?.toString() ?? '')).toBe('')

  // A task opens the task peek, not the event form
  await chips.first().click()
  await expect(field(page, 'task-title')).toHaveValue(`일정 ${stamp}`)
})

test('calendar: quick event in Korean lands on the week grid', async ({ page }) => {
  await login(page)
  const stamp = Date.now()
  const tomorrow = addDays(today(), 1)

  await page.goto(`/calendar/week/${tomorrow}`)
  await hydrated(page)
  await page.getByRole('button', { name: '새 일정' }).first().click()
  await page.getByPlaceholder('내일 오후 3시 회의').fill(`내일 오후 3시 회의${stamp}`)
  await page.keyboard.press('Enter')
  // The draft opens in its form: Enter saves it
  await page.waitForTimeout(500)
  await page.keyboard.press('Enter')

  await expect.poll(async () => {
    const events = await api<{ title: string, start: string }[]>(page, 'get', `/api/events?start=${tomorrow}T00:00:00&end=${addDays(tomorrow, 1)}T00:00:00`)
    return events.find(event => event.title === `회의${stamp}`)?.start
  }).toBe(`${tomorrow}T15:00:00`)

  await page.goto(`/calendar/day/${tomorrow}`)
  await hydrated(page)
  await expect(page.locator('[data-event]').filter({ hasText: `회의${stamp}` })).toBeVisible()
})
