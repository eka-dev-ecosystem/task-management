import fs from 'node:fs'
import path from 'node:path'

import type { Page } from '@playwright/test'
import { expect } from '@playwright/test'

export const QA_UI_EMAIL = 'qa.master.ui@taskhub.test'
export const QA_AUTH_EMAIL = 'qa.auth@taskhub.test'
export const QA_LIMIT_EMAIL = 'qa.limit@taskhub.test'
export const QA_REGLIMIT_EMAIL = 'qa.reglimit@taskhub.test'
export const QA_PASSWORD = 'QaPassword123!'

export const ARTIFACTS_DIR = path.resolve(process.cwd(), 'e2e-artifacts')

export async function saveKeyScreenshot(page: Page, filename: string): Promise<void> {
  fs.mkdirSync(ARTIFACTS_DIR, { recursive: true })
  await page.screenshot({ path: path.join(ARTIFACTS_DIR, filename), fullPage: false })
}

export async function setLocaleAndTheme(
  page: Page,
  locale: 'en' | 'id' = 'en',
  theme: 'light' | 'dark' = 'light'
): Promise<void> {
  await page.addInitScript(
    ({ nextLocale, nextTheme }) => {
      window.localStorage.setItem('locale', nextLocale)
      window.localStorage.setItem('theme', nextTheme)
    },
    { nextLocale: locale, nextTheme: theme }
  )
}

export async function loginWithEmail(
  page: Page,
  email: string,
  password: string = QA_PASSWORD
): Promise<void> {
  await page.goto('/login')
  await page.locator('#auth-email').fill(email)
  await page.locator('#auth-password').fill(password)
  await page.locator('form button[type="submit"]').click()
  await expect(page).toHaveURL(/\/(dashboard|tasks|projects|notes|calendar|reminders|settings)/)
}
