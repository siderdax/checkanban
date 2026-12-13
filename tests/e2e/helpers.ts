import { expect, type Locator, type Page } from '@playwright/test'

/** Nuxt UI inputs put data-testid on the native element; wrappers put it on a parent. */
export function field(scope: Page | Locator, id: string) {
  return scope.locator(`input[data-testid="${id}"], textarea[data-testid="${id}"], [data-testid="${id}"] textarea, [data-testid="${id}"] input`).first()
}

export async function login(page: Page, path = '/') {
  await page.goto(path)
  await page.waitForURL(/\/login/)
  await page.waitForSelector('html[data-hydrated]')
  await page.getByTestId('mock-login').click()
  await expect(page).not.toHaveURL(/\/login/)
  await page.waitForSelector('html[data-hydrated]')
}

export async function createTask(page: Page, title: string) {
  await page.getByTestId('sidebar-new-task').click()
  await page.getByTestId('new-task-title').fill(title)
  await page.getByTestId('new-task-submit').click()
  await expect(page.getByTestId('task-card').filter({ hasText: title })).toBeVisible()
}
