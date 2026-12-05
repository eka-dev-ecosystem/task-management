import { Calendar } from 'primereact/calendar'
import React, { useEffect, useState } from 'react'

import { FlexMarkdownEditor } from '@/components'
import { useTranslation } from '@/i18n'
import type { Subtask } from '@/types'

interface SubtaskDetailPanelProps {
  taskId: number
  taskTitle: string
  subtasks: Subtask[]
  activeSubtaskId: number
  isRecurring?: boolean
  onBack: () => void
  onSelectSubtask: (subtaskId: number) => void
  onToggleComplete: (subtask: Subtask, completed: boolean) => void
  onToggleCancel: (subtask: Subtask, cancelled: boolean) => void
  onDelete: (subtaskId: number, subtaskTitle: string) => void
  onUpdate: (params: {
    taskId: number
    subtaskId: number
    title?: string
    description?: string
    dueDate?: string | null
    isSkippable?: boolean
  }) => Promise<unknown>
}

export const SubtaskDetailPanel: React.FC<SubtaskDetailPanelProps> = ({
  taskId,
  taskTitle,
  subtasks,
  activeSubtaskId,
  isRecurring = false,
  onBack,
  onSelectSubtask,
  onToggleComplete,
  onToggleCancel,
  onDelete,
  onUpdate
}) => {
  const { t, locale } = useTranslation()

  const currentIndex = subtasks.findIndex((s) => s.id === activeSubtaskId)
  const subtask = currentIndex >= 0 ? subtasks[currentIndex] : null

  const [editTitle, setEditTitle] = useState('')
  const [editDescription, setEditDescription] = useState('')
  const [editDueDate, setEditDueDate] = useState<Date | null>(null)
  const [editIsSkippable, setEditIsSkippable] = useState(true)
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    if (!subtask) return
    setEditTitle(subtask.title)
    setEditDescription(subtask.description || '')
    setEditDueDate(subtask.due_date ? new Date(subtask.due_date) : null)
    setEditIsSkippable(subtask.is_skippable ?? true)
  }, [subtask])

  // Keyboard Alt+ArrowLeft / Alt+ArrowRight navigation across subtasks
  useEffect(() => {
    if (!subtask) return
    const handleKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const isTyping =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      if (isTyping || !e.altKey) return

      if (e.key === 'ArrowLeft' && currentIndex > 0) {
        e.preventDefault()
        onSelectSubtask(subtasks[currentIndex - 1].id)
      } else if (e.key === 'ArrowRight' && currentIndex < subtasks.length - 1) {
        e.preventDefault()
        onSelectSubtask(subtasks[currentIndex + 1].id)
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [subtask, currentIndex, subtasks, onSelectSubtask])

  if (!subtask) {
    return null
  }

  const prevSubtask = currentIndex > 0 ? subtasks[currentIndex - 1] : null
  const nextSubtask = currentIndex < subtasks.length - 1 ? subtasks[currentIndex + 1] : null

  const isDirty =
    editTitle.trim() !== subtask.title ||
    editDescription !== (subtask.description || '') ||
    (editDueDate ? editDueDate.toISOString() : null) !==
      (subtask.due_date ? new Date(subtask.due_date).toISOString() : null) ||
    editIsSkippable !== (subtask.is_skippable ?? true)

  const handleReset = () => {
    setEditTitle(subtask.title)
    setEditDescription(subtask.description || '')
    setEditDueDate(subtask.due_date ? new Date(subtask.due_date) : null)
    setEditIsSkippable(subtask.is_skippable ?? true)
  }

  const handleSave = async () => {
    if (!editTitle.trim()) return
    setIsSaving(true)
    try {
      await onUpdate({
        taskId,
        subtaskId: subtask.id,
        title: editTitle.trim(),
        description: editDescription.trim(),
        dueDate: isRecurring ? null : editDueDate ? editDueDate.toISOString() : null,
        isSkippable: editIsSkippable
      })
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="flex flex-col flex-1 min-h-0 animate-fade-in">
      {/* Subtask Detail Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 px-5 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/70 shrink-0">
        {/* Back + Breadcrumb */}
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer shrink-0"
          >
            <i className="pi pi-arrow-left text-[10px]" />
            <span>{t('taskDrawer.backToTask')}</span>
          </button>

          <div className="hidden sm:flex items-center gap-1.5 min-w-0 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-mono font-semibold text-slate-600 dark:text-slate-300 shrink-0">
              {t('taskDrawer.taskIdBadge', { id: taskId })}
            </span>
            <i className="pi pi-chevron-right text-[9px] text-slate-400 shrink-0" />
            <span className="truncate max-w-[220px]" title={taskTitle}>
              {taskTitle}
            </span>
          </div>
        </div>

        {/* Subtask Stepper (Prev / Position / Next) & Delete */}
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="text-[11px] font-mono font-semibold px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800/60">
            {t('taskDrawer.subtaskPosition', {
              current: currentIndex + 1,
              total: subtasks.length
            })}
          </span>

          <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <button
              type="button"
              disabled={!prevSubtask}
              onClick={() => prevSubtask && onSelectSubtask(prevSubtask.id)}
              title={t('taskDrawer.prevSubtask')}
              className="px-2 py-1 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <i className="pi pi-chevron-left text-[10px]" />
            </button>
            <div className="w-px h-4 bg-slate-200 dark:bg-slate-800" />
            <button
              type="button"
              disabled={!nextSubtask}
              onClick={() => nextSubtask && onSelectSubtask(nextSubtask.id)}
              title={t('taskDrawer.nextSubtask')}
              className="px-2 py-1 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <i className="pi pi-chevron-right text-[10px]" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => onDelete(subtask.id, subtask.title)}
            title={t('taskDrawer.deleteSubtaskTooltip')}
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer"
          >
            <i className="pi pi-trash text-xs" />
          </button>
        </div>
      </div>

      {/* Scrollable Subtask Detail Body */}
      <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
        {/* Status Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                onToggleComplete(subtask, subtask.is_cancelled ? true : !subtask.is_completed)
              }
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer border ${
                subtask.is_completed
                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-emerald-400 hover:text-emerald-600'
              }`}
            >
              <i
                className={`pi ${
                  subtask.is_completed ? 'pi-check-circle text-emerald-500' : 'pi-circle'
                } text-xs`}
              />
              <span>
                {subtask.is_completed
                  ? t('taskDrawer.subtaskCompletedStatus')
                  : t('taskDrawer.markSubtaskComplete')}
              </span>
            </button>

            <button
              type="button"
              disabled={subtask.is_skippable === false}
              onClick={() => onToggleCancel(subtask, !subtask.is_cancelled)}
              title={
                subtask.is_skippable === false
                  ? t('taskDrawer.subtaskNotSkippableTooltip')
                  : undefined
              }
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                subtask.is_skippable === false
                  ? 'opacity-45 cursor-not-allowed border-slate-200 dark:border-slate-800 text-slate-400'
                  : subtask.is_cancelled
                    ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-300 cursor-pointer'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 cursor-pointer'
              }`}
            >
              <i className={`pi ${subtask.is_cancelled ? 'pi-undo' : 'pi-ban'} text-[11px]`} />
              <span>
                {subtask.is_cancelled ? t('taskDrawer.unskipSubtask') : t('taskDrawer.skipSubtask')}
              </span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {subtask.is_skippable === false && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border border-rose-200/60 dark:border-rose-800/60">
                <i className="pi pi-lock text-[9px]" />
                {t('taskDrawer.subtaskMandatory')}
              </span>
            )}
            {subtask.is_cancelled && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 border border-amber-200/60 dark:border-amber-800/60">
                <i className="pi pi-ban text-[9px]" />
                {t('taskDrawer.subtaskSkipped')}
              </span>
            )}
          </div>
        </div>

        {/* Subtask Title */}
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
            {t('taskDrawer.subtaskTitlePlaceholder')} <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            className={`w-full text-base sm:text-lg font-bold bg-transparent border-b border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-700 focus:border-indigo-500 pb-1.5 focus:outline-none transition-colors ${
              subtask.is_completed || subtask.is_cancelled
                ? 'line-through text-slate-400 dark:text-slate-500'
                : 'text-slate-900 dark:text-slate-100'
            }`}
          />
        </div>

        {/* Subtask Details / Notes (Flex Markdown Reader + Editor) */}
        <FlexMarkdownEditor
          value={editDescription}
          onChange={setEditDescription}
          label={t('taskDrawer.subtaskDetails')}
          placeholder={t('taskDrawer.subtaskDescriptionPlaceholder')}
          emptyText={t('taskDrawer.noSubtaskNotes')}
          defaultMode="preview"
          resetKey={subtask.id}
          minRows={7}
        />

        {/* Subtask Metadata Card */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-4">
          {!isRecurring && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                  {t('taskDrawer.subtaskDueDate')}
                </label>
                {editDueDate && (
                  <button
                    type="button"
                    onClick={() => setEditDueDate(null)}
                    className="text-[10px] text-slate-400 hover:text-rose-500 flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <i className="pi pi-times text-[9px]" />
                    <span>{t('common.clear')}</span>
                  </button>
                )}
              </div>
              <Calendar
                value={editDueDate}
                onChange={(e) => setEditDueDate((e.value as Date) || null)}
                showTime
                hourFormat="24"
                showIcon
                dateFormat="dd/mm/yy"
                locale={locale}
                placeholder={t('taskDrawer.subtaskDueDatePlaceholder')}
                className="w-full text-xs"
                inputClassName="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-800 dark:text-slate-200 focus:border-indigo-500 focus:outline-none transition-colors"
                touchUI={false}
                showButtonBar
              />
            </div>
          )}

          <div className="flex flex-col justify-center gap-1.5">
            <label className="flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={editIsSkippable}
                onChange={(e) => setEditIsSkippable(e.target.checked)}
                className="rounded border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-indigo-600 focus:ring-0 cursor-pointer"
              />
              <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                {t('taskDrawer.subtaskSkippable')}
              </span>
            </label>
            {!editIsSkippable && (
              <p className="text-[11px] text-amber-600 dark:text-amber-400 font-medium pl-6">
                {t('taskDrawer.subtaskMandatoryNote')}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Subtask Detail Sticky Footer */}
      <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/95 dark:bg-slate-950/90 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          {isSaving ? (
            <span className="flex items-center gap-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400">
              <i className="pi pi-spin pi-spinner text-xs" />
              <span>{t('taskDrawer.savingChanges')}</span>
            </span>
          ) : isDirty ? (
            <span className="flex items-center gap-1.5 text-xs font-medium text-amber-600 dark:text-amber-400">
              <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse shrink-0" />
              <span>{t('taskDrawer.unsavedChanges')}</span>
            </span>
          ) : (
            <span className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 font-medium">
              <i className="pi pi-check-circle text-xs text-emerald-500" />
              <span>{t('taskDrawer.saved')}</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isDirty && (
            <button
              type="button"
              onClick={handleReset}
              disabled={isSaving}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
            >
              {t('taskDrawer.resetChanges')}
            </button>
          )}
          <button
            type="button"
            onClick={onBack}
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-400 transition-colors cursor-pointer"
          >
            {t('taskDrawer.backToTask')}
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving || !isDirty || !editTitle.trim()}
            className="min-w-[120px] justify-center px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-xs font-semibold text-white shadow-sm flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            {isSaving && <i className="pi pi-spin pi-spinner text-[10px]" />}
            {isSaving ? t('taskDrawer.savingChanges') : t('taskDrawer.saveChanges')}
          </button>
        </div>
      </div>
    </div>
  )
}
