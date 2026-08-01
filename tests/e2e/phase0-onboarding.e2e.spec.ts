import { expect, test } from '@playwright/test'

test.describe('Phase 0 onboarding', () => {
  test('register through profiles to home', async ({ page }) => {
    const stamp = Date.now()
    const email = `e2e-${stamp}@test.com`
    const householdName = `E2E House ${stamp}`
    const profileName = 'Alex'

    await page.goto('http://localhost:3000/register')
    await page.getByLabel('Email').fill(email)
    await page.getByLabel('Password').fill('testtest')
    await page.getByLabel('Household').fill(householdName)
    await page.getByRole('button', { name: 'Create account' }).click()

    await expect(page).toHaveURL(/\/onboarding\/profiles$/)

    await page.getByLabel('Name').first().fill(profileName)
    await page.getByRole('button', { name: 'Continue' }).click()

    await expect(page).toHaveURL('http://localhost:3000/')
    await expect(page.getByRole('heading', { name: householdName })).toBeVisible()
    await expect(page.getByText(profileName, { exact: true })).toBeVisible()
  })
})
