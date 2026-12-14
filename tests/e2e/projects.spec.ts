import { expect, test } from '@playwright/test'
import { login } from './helpers'

test('projects: add with a colour, edit name and colour, delete', async ({ page }) => {
  await login(page, '/projects')
  await page.waitForLoadState('networkidle')
  const name = `P${Date.now()}`
  const renamed = `${name}-x`
  const row = (text: string) => page.getByTestId('project-row').filter({ hasText: text })

  // Add
  await page.getByTestId('project-add').click()
  await page.getByTestId('project-name').fill(name)
  await page.getByTestId('project-color-rose').click()
  await page.getByTestId('project-save').click()
  await expect(row(name)).toBeVisible()
  await expect(row(name).locator('span.rounded-full').first()).toHaveClass(/bg-rose-300/)

  // The same name is refused in the dialog
  await page.getByTestId('project-add').click()
  await page.getByTestId('project-name').fill(name)
  await expect(page.getByTestId('project-duplicate')).toBeVisible()
  await expect(page.getByTestId('project-save')).toBeDisabled()
  await page.keyboard.press('Escape')

  // Edit
  await row(name).getByTestId('project-edit').click()
  await page.getByTestId('project-name').fill(renamed)
  await page.getByTestId('project-color-indigo').click()
  await page.getByTestId('project-save').click()
  await expect(row(renamed)).toBeVisible()
  await expect(row(renamed).locator('span.rounded-full').first()).toHaveClass(/bg-indigo-300/)

  // Delete
  await row(renamed).getByTestId('project-delete').click()
  await page.getByRole('button', { name: '삭제' }).last().click()
  await expect(row(renamed)).toHaveCount(0)
})
