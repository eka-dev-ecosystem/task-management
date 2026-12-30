import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'

import { loginWithEmail, QA_UI_EMAIL, saveKeyScreenshot, setLocaleAndTheme } from './helpers'

const MAIN_TASK_TITLE = '[QA-715] Task Uji Utama (Focus, Subtasks, Comments)'
const SUBTASK_1_TITLE = '[QA-715] Subtask 1 — Untuk Uji Komentar & Link'
const SUBTASK_2_TITLE = '[QA-715] Subtask 2 — Ubah ke Wajib (Non-Skippable)'
const SUBTASK_3_TITLE = '[QA-715] Subtask 3 — Untuk Uji Skip & Guard Skippable'
const RECURRING_TITLE = '[QA-715] Template Rutin Harian'

const getTaskModal = (page: Page) =>
  page
    .locator('div.fixed.inset-0.z-50')
    .filter({ has: page.getByText(/TASK-\d+/) })
    .first()

test.describe('Tasks, Subtask Guards, Quick Comments & PrimeReact (Task #715)', () => {
  test.beforeEach(async ({ page }) => {
    await setLocaleAndTheme(page, 'en', 'light')
    await loginWithEmail(page, QA_UI_EMAIL)
    await page.goto('/tasks')
    await expect(page.getByText(MAIN_TASK_TITLE).first()).toBeVisible()
  })

  test('manual sync and offline/online recovery (#3118)', async ({ page, context }) => {
    const syncButton = page.locator('header button[aria-label]').filter({
      has: page.locator('i.pi-sync')
    })
    await syncButton.click()
    await expect(page.getByText(MAIN_TASK_TITLE).first()).toBeVisible()

    await context.setOffline(true)
    await page.waitForTimeout(400)
    await context.setOffline(false)
    await syncButton.click()
    await expect(page.getByText(MAIN_TASK_TITLE).first()).toBeVisible()
  })

  test('view-first TaskDetailModal ignores click/dblclick on description and supports Edit/Cancel (#3120)', async ({
    page
  }) => {
    await page.getByText(MAIN_TASK_TITLE).first().click()
    const modal = getTaskModal(page)
    await expect(modal).toBeVisible()
    await expect(modal.getByRole('button', { name: /Edit$/i }).first()).toBeVisible()
    await expect(modal.getByText('Edit Mode')).toHaveCount(0)

    const descText = modal.getByText(/Deskripsi seed dengan/)
    await descText.click()
    await descText.dblclick()
    await expect(modal.getByText('Edit Mode')).toHaveCount(0)

    await saveKeyScreenshot(page, '03-task-detail-view-mode.png')

    await modal.getByRole('button', { name: /Edit$/i }).first().click()
    await expect(modal.getByText('Edit Mode')).toBeVisible()
    await modal.getByRole('button', { name: 'Cancel Edit' }).click()
    await expect(modal.getByText('Edit Mode')).toHaveCount(0)
  })

  test('subtask Required badge, skipped checkbox guard & recurring template (#3121)', async ({
    page
  }) => {
    await page.getByText(MAIN_TASK_TITLE).first().click()
    const modal = getTaskModal(page)
    await expect(modal).toBeVisible()

    // Set Subtask 2 to Required (non-skippable)
    await modal.getByText(SUBTASK_2_TITLE).click()
    await modal.getByRole('button', { name: 'Edit Subtask' }).click()
    const skippableLabel = modal.getByText('Can be skipped (optional)')
    const skippableCheckbox = modal.getByLabel('Can be skipped (optional)')
    await skippableLabel.click()
    await expect(modal.getByText('This subtask is required and cannot be skipped')).toBeVisible()
    await modal.getByRole('button', { name: 'Save Changes' }).click()
    await modal.getByRole('button', { name: 'Back to Task' }).first().click()

    // Assert Required badge visible on Subtask 2 row and Skip button disabled
    const subtask2Row = modal.locator('div.group').filter({ hasText: SUBTASK_2_TITLE }).first()
    await expect(subtask2Row.getByText('Required')).toBeVisible()
    const skipBtn2 = subtask2Row.locator('button').filter({ has: page.locator('i.pi-ban') })
    await expect(skipBtn2).toBeDisabled()

    // Skip Subtask 3 and verify skippable checkbox is disabled while skipped
    const subtask3Row = modal.locator('div.group').filter({ hasText: SUBTASK_3_TITLE }).first()
    await subtask3Row
      .locator('button')
      .filter({ has: page.locator('i.pi-ban') })
      .click()
    await expect(subtask3Row.getByText('Skipped')).toBeVisible()

    await saveKeyScreenshot(page, '04-subtask-required-and-skipped-guard.png')

    await modal.getByText(SUBTASK_3_TITLE).click()
    await modal.getByRole('button', { name: 'Edit Subtask' }).click()
    await expect(skippableCheckbox).toBeDisabled()
    await modal.getByRole('button', { name: 'Cancel Edit' }).click()

    // Restore Subtask 3 (reactivate) and Subtask 2 (skippable=true)
    await modal.getByRole('button', { name: 'Reactivate Subtask' }).click()
    await modal.getByRole('button', { name: 'Back to Task' }).first().click()

    await modal.getByText(SUBTASK_2_TITLE).click()
    await modal.getByRole('button', { name: 'Edit Subtask' }).click()
    await modal.getByText('Can be skipped (optional)').click()
    await modal.getByRole('button', { name: 'Save Changes' }).click()
    await modal.getByRole('button', { name: 'Back to Task' }).first().click()
    await page.keyboard.press('Escape')

    // Verify Recurring Templates tab shows seeded template and subtasks
    await page.getByRole('button', { name: /Recurring Templates/i }).click()
    await expect(page.getByText(RECURRING_TITLE).first()).toBeVisible()
  })

  test('quick comment modal scope toggle, Ctrl+Enter send, nested delete confirm & Esc guard (#3138)', async ({
    page
  }) => {
    await page.getByText(MAIN_TASK_TITLE).first().click()
    const taskModal = getTaskModal(page)
    await expect(taskModal).toBeVisible()

    // Open Quick Comment Modal from Subtask 1 open-comment badge
    const subtask1Row = taskModal.locator('div.group').filter({ hasText: SUBTASK_1_TITLE }).first()
    await subtask1Row
      .locator('button')
      .filter({ has: page.locator('i.pi-comment') })
      .click()

    const commentModal = page.locator('dialog[open]').last()
    await expect(commentModal.getByText(`#1 ${SUBTASK_1_TITLE}`).first()).toBeVisible()
    await expect(commentModal.getByRole('button', { name: /This subtask/i })).toBeVisible()

    // Toggle scope to All task comments and back
    await commentModal.getByRole('button', { name: /All task comments/i }).click()
    await expect(commentModal.getByText(/Komentar terbuka seed dengan/)).toBeVisible()
    await expect(commentModal.getByText(/Komentar seed sudah selesai/)).toBeVisible()
    await commentModal.getByRole('button', { name: /This subtask/i }).click()

    // Send via Ctrl+Enter
    const textarea = commentModal.locator('textarea').first()
    await textarea.fill('E2E Quick Comment Web')
    await textarea.press('Control+Enter')
    await expect(commentModal.getByText('E2E Quick Comment Web')).toBeVisible()

    await saveKeyScreenshot(page, '05-quick-comment-modal.png')

    // Open nested Delete Comment confirm, press Esc once (only confirm dialog closes)
    const commentCard = commentModal
      .locator('div')
      .filter({ hasText: 'E2E Quick Comment Web' })
      .filter({ has: page.locator('button[title="Delete comment"]') })
      .last()
    await commentCard.locator('button[title="Delete comment"]').click()

    const confirmDialog = page.locator('dialog[open]').last()
    await expect(confirmDialog.getByText('Delete Comment')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(commentModal.getByText('E2E Quick Comment Web')).toBeVisible()

    // Delete cleanly
    await commentCard.locator('button[title="Delete comment"]').click()
    await page.locator('dialog[open]').last().getByRole('button', { name: 'Delete' }).click()
    await expect(commentModal.getByText('E2E Quick Comment Web')).toHaveCount(0)
  })

  test('PrimeReact Create Task form Chips addOnBlur & Dark Mode (#3119)', async ({ page }) => {
    const tempTitle = 'E2E Temp Chips Task'
    await page.getByRole('button', { name: /New Task|Create Task/i }).first().click()

    const form = page
      .locator('form')
      .filter({ has: page.getByRole('button', { name: 'Create Task' }) })
    await form.locator('input').first().fill(tempTitle)

    // Type tag without pressing Enter
    const chipsInput = form.locator('.p-chips-input-token input')
    await chipsInput.fill('tagtanpaenter')
    await form.getByRole('button', { name: 'Create Task' }).click()

    await expect(page.getByText(tempTitle).first()).toBeVisible()

    // Toggle Dark Mode and capture screenshot
    await page.locator('header button[title="Dark Mode"]').click()
    await saveKeyScreenshot(page, '06-tasks-dark-mode.png')

    // Open temp task, assert tag saved, then delete it cleanly
    await page.getByText(tempTitle).first().click()
    const modal = getTaskModal(page)
    await expect(modal.getByText(/tagtanpaenter/)).toBeVisible()
    await modal
      .locator('button')
      .filter({ has: page.locator('i.pi-trash') })
      .first()
      .click()
    await page.locator('.p-confirm-dialog-accept').click()
    await expect(page.getByText(tempTitle)).toHaveCount(0)
  })
})
