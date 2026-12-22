import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test('renders the starter home page', async ({ page }) => {
  await page.goto('/')

  await expect(
    page.getByRole('heading', { level: 1, name: 'AI-ready React starter' }),
  ).toBeVisible()
})

test('has no automatically detectable accessibility violations', async ({ page }) => {
  await page.goto('/')

  const results = await new AxeBuilder({ page }).analyze()
  expect(results.violations).toEqual([])
})
