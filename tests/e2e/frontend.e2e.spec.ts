import { expect, test } from '@playwright/test'

test.describe('Frontend auth gate', () => {
  test('redirects anonymous users to login', async ({ page }) => {
    await page.goto('http://localhost:3000/')
    await expect(page).toHaveURL(/\/login$/)
  })
})
