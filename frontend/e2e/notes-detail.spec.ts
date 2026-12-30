import { expect, test } from '@playwright/test'

import { loginWithEmail, QA_UI_EMAIL, saveKeyScreenshot, setLocaleAndTheme } from './helpers'

const NOTE_MD_TITLE = '[QA-715] Panduan Markdown & Code Block'
const NOTE_ACTIONABLE_TITLE = '[QA-715] Catatan Actionable'

test.describe('View-First NoteDetailModal (Task #715 / Subtask #3165)', () => {
  test.beforeEach(async ({ page }) => {
    await setLocaleAndTheme(page, 'en', 'light')
    await loginWithEmail(page, QA_UI_EMAIL)
  })

  test('reader mode, URL query, copy, live pin, tag filter, dashboard, Cmd+K, footer & nested delete Esc guard', async ({
    page
  }) => {
    await page.goto('/notes')
    await expect(page.getByText(NOTE_MD_TITLE).first()).toBeVisible()

    // Open NoteDetailModal directly as Reader
    await page.getByText(NOTE_MD_TITLE).first().click()
    const modal = page.locator('dialog[open]').first()
    await expect(modal).toBeVisible()
    await expect(page).toHaveURL(/\/notes\?note=19/)
    await expect(modal.getByText('Edit Idea Note')).toHaveCount(0)

    // Click and double-click Markdown body should NOT enter edit mode
    const mdText = modal.getByText(/Catatan uji reader Markdown/)
    await mdText.click()
    await mdText.dblclick()
    await expect(modal.getByText('Edit Idea Note')).toHaveCount(0)

    // Copy content button updates to Copied
    await modal.getByRole('button', { name: 'Copy content' }).click()
    await expect(modal.getByRole('button', { name: 'Copied' })).toBeVisible()

    // Live Pin / Unpin inside modal
    await modal.getByRole('button', { name: 'Pin to top' }).click()
    await expect(modal.getByText('Pinned')).toBeVisible()
    await saveKeyScreenshot(page, '07-note-detail-reader.png')
    await modal.getByRole('button', { name: 'Unpin note' }).click()
    await expect(modal.getByText('Pinned')).toHaveCount(0)

    // Knowledge footer shows How-To / Storage and hides Convert to Task
    await expect(modal.getByText('How-To / Storage')).toBeVisible()
    await expect(modal.getByRole('button', { name: /Convert to Task/i })).toHaveCount(0)

    // Click #ci-cd tag chip closes modal & filters list
    await modal.getByRole('button', { name: /#?ci-cd/i }).click()
    await expect(page).toHaveURL(/tag=ci-cd/)
    await page.getByRole('button', { name: /All Tags/i }).click()

    // Actionable note shows Convert to Task button
    await page.getByText(NOTE_ACTIONABLE_TITLE).first().click()
    const actionableModal = page.locator('dialog[open]').first()
    await expect(actionableModal.getByRole('button', { name: /Convert to Task/i })).toBeVisible()
    await page.keyboard.press('Escape')

    // Open from Dashboard -> Recent Ideas
    await page.goto('/dashboard')
    await page.getByText(NOTE_MD_TITLE).first().click()
    await expect(page.locator('dialog[open]').first()).toBeVisible()
    await page.keyboard.press('Escape')

    // Open via Command Palette (Ctrl+K)
    await page.keyboard.press('Control+k')
    await page.locator('input[placeholder*="Search"], input[type="text"]').last().fill('Panduan Markdown')
    await page.getByText(NOTE_MD_TITLE).last().click()
    await expect(page).toHaveURL(/\/notes\?note=19/)
    await expect(page.locator('dialog[open]').first()).toBeVisible()
    await page.keyboard.press('Escape')

    // Create temp note, verify nested Delete Confirm + Esc guard, then delete cleanly
    const tempNoteTitle = 'E2E Temp Delete Note'
    await page.getByRole('button', { name: /Write New Idea/i }).click()
    const noteForm = page.locator('form').filter({ has: page.getByRole('button', { name: 'Save Note' }) })
    await noteForm.locator('input').first().fill(tempNoteTitle)
    await noteForm.getByRole('button', { name: 'Save Note' }).click()
    await expect(page.getByText(tempNoteTitle).first()).toBeVisible()

    await page.getByText(tempNoteTitle).first().click()
    const tempModal = page.locator('dialog[open]').first()
    await tempModal
      .locator('button')
      .filter({ has: page.locator('i.pi-trash') })
      .first()
      .click()

    const deleteConfirm = page.locator('dialog[open]').last()
    await expect(deleteConfirm.getByText('Delete Idea Note')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(tempModal.getByText(tempNoteTitle)).toBeVisible()

    await tempModal
      .locator('button')
      .filter({ has: page.locator('i.pi-trash') })
      .first()
      .click()
    await page.locator('dialog[open]').last().getByRole('button', { name: 'Delete' }).click()
    await expect(page.getByText(tempNoteTitle)).toHaveCount(0)

    // Dark Mode reader screenshot
    await page.locator('header button[title="Dark Mode"]').click()
    await page.getByText(NOTE_MD_TITLE).first().click()
    await expect(page.locator('dialog[open]').first()).toBeVisible()
    await saveKeyScreenshot(page, '08-note-detail-dark.png')
  })
})
