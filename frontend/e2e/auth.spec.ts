import { expect, test } from '@playwright/test'

import {
  loginWithEmail,
  QA_AUTH_EMAIL,
  QA_LIMIT_EMAIL,
  QA_PASSWORD,
  QA_REGLIMIT_EMAIL,
  saveKeyScreenshot,
  setLocaleAndTheme
} from './helpers'

const DAILY_LIMIT_EN =
  'Daily verification PIN limit reached (max 3 per 24 hours). Please try again tomorrow.'
const DAILY_LIMIT_ID =
  'Batas permintaan PIN harian tercapai (maks. 3x per 24 jam). Silakan coba lagi besok.'

test.describe('Auth Email/Password & PIN Daily Limit (Task #715 / Subtask #3153)', () => {
  test.beforeEach(async ({ page }) => {
    await setLocaleAndTheme(page, 'en', 'light')
  })

  test('login UI, invalid credentials, register email validation & password toggle', async ({
    page
  }) => {
    await page.goto('/login')

    await expect(page.getByRole('button', { name: 'Sign In' }).first()).toBeVisible()
    await expect(page.getByRole('button', { name: 'Create Account' })).toBeVisible()
    await expect(page.getByRole('button', { name: /Continue with Google/i })).toBeVisible()
    await expect(page.getByRole('button', { name: /Continue with Apple/i })).toBeVisible()

    // Invalid credentials
    await page.locator('#auth-email').fill(QA_AUTH_EMAIL)
    await page.locator('#auth-password').fill('SalahBanget1')
    await page.locator('form button[type="submit"]').click()
    await expect(page.getByRole('alert')).toContainText('Invalid email or password.')

    // Switch to Register tab and validate email format on Send PIN
    await page.getByRole('button', { name: 'Create Account' }).click()
    await page.locator('#auth-email').fill('bukan-email')
    await page.getByRole('button', { name: 'Send PIN' }).click()
    await expect(page.getByRole('alert')).toContainText('Please enter a valid email address.')

    // Show / Hide password toggle
    const passwordInput = page.locator('#auth-password')
    await passwordInput.fill('Secret123!')
    await expect(passwordInput).toHaveAttribute('type', 'password')
    await page.getByRole('button', { name: 'Show password' }).click()
    await expect(passwordInput).toHaveAttribute('type', 'text')
    await page.getByRole('button', { name: 'Hide password' }).click()
    await expect(passwordInput).toHaveAttribute('type', 'password')

    await saveKeyScreenshot(page, '01-auth-login-validation.png')
  })

  test('valid email/password login shows Password enabled badge in Settings and logs out', async ({
    page
  }) => {
    await loginWithEmail(page, QA_AUTH_EMAIL, QA_PASSWORD)
    await page.goto('/settings')

    await expect(page.getByRole('heading', { name: /Password & Security/i })).toBeVisible()
    await expect(page.getByText('Password enabled')).toBeVisible()

    await page.locator('button[title="Sign Out"]').click()
    await expect(page).toHaveURL(/\/(auth\/)?login/)
  })

  test('1-click daily PIN limit 3x/24h across Register, Forgot Password & Settings (EN + ID)', async ({
    page
  }) => {
    await page.goto('/login')

    // 1. Register limit
    await page.getByRole('button', { name: 'Create Account' }).click()
    await page.locator('#auth-email').fill(QA_REGLIMIT_EMAIL)
    await page.getByRole('button', { name: 'Send PIN' }).click()
    await expect(page.getByRole('alert')).toContainText(DAILY_LIMIT_EN)

    // 2. Forgot password limit
    await page.getByRole('button', { name: 'Sign In' }).first().click()
    await page.getByRole('button', { name: 'Forgot password?' }).click()
    await page.locator('#auth-email').fill(QA_LIMIT_EMAIL)
    await page.getByRole('button', { name: 'Send PIN' }).click()
    await expect(page.getByRole('alert')).toContainText(DAILY_LIMIT_EN)

    // 3. Settings reset PIN limit
    await page.getByRole('button', { name: 'Back to Sign In' }).click()
    await loginWithEmail(page, QA_LIMIT_EMAIL, QA_PASSWORD)
    await page.goto('/settings')
    await page.getByRole('button', { name: `Send PIN to ${QA_LIMIT_EMAIL}` }).click()
    await expect(page.getByRole('alert')).toContainText(DAILY_LIMIT_EN)

    await saveKeyScreenshot(page, '02-auth-pin-daily-limit.png')

    // Verify EN -> ID locale switch renders Indonesian copy (re-click to fetch localized error)
    await page.locator('header button').filter({ hasText: 'EN' }).first().click()
    await expect(page.getByRole('heading', { name: /Kata Sandi & Keamanan/i })).toBeVisible()
    await page.getByRole('button', { name: new RegExp(`Kirim PIN ke ${QA_LIMIT_EMAIL}`) }).click()
    await expect(page.getByRole('alert')).toContainText(DAILY_LIMIT_ID)
  })
})
