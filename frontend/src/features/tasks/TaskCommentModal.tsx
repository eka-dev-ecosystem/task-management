import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'

import { TaskCommentsPanel } from '@/features/tasks/TaskCommentsPanel'
import { useDeleteTaskComment } from '@/hooks'
import { useTranslation } from '@/i18n'
import type { Subtask, TaskComment } from '@/types'

interface TaskCommentModalProps {
  isOpen: boolean
  taskId: number
  taskTitle: string
  subtasks: Subtask[]
  initialSubtaskId: number | null
  onClose: () => void
  onOpenFullCommentsTab?: (subtaskId: number | null) => void
}

export const TaskCommentModal: React.FC<TaskCommentModalProps> = ({
  isOpen,
  taskId,
  taskTitle,
  subtasks,
  initialSubtaskId,
  onClose,
  onOpenFullCommentsTab
}) => {
  const { t } = useTranslation()
  const headingId = useId()
  const deleteHeadingId = useId()

  const dialogRef = useRef<HTMLDialogElement | null>(null)
  const confirmDialogRef = useRef<HTMLDialogElement | null>(null)
  const [dialogEl, setDialogEl] = useState<HTMLDialogElement | null>(null)
  const [pendingDeleteComment, setPendingDeleteComment] = useState<TaskComment | null>(null)

  const deleteMutation = useDeleteTaskComment()

  const setDialogRef = useCallback((node: HTMLDialogElement | null) => {
    dialogRef.current = node
    setDialogEl(node)
  }, [])

  const activeSubtaskInfo = useMemo(() => {
    if (initialSubtaskId === null) return null
    const index = subtasks.findIndex((st) => st.id === initialSubtaskId)
    if (index < 0) return null
    return { subtask: subtasks[index], index }
  }, [subtasks, initialSubtaskId])

  // Sync main native <dialog> open/close state with isOpen
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    if (isOpen) {
      if (!dialog.open) {
        dialog.showModal()
      }
    } else if (dialog.open) {
      dialog.close()
    }
  }, [isOpen])

  // Sync nested confirm delete <dialog> open/close state
  useEffect(() => {
    const confirmEl = confirmDialogRef.current
    if (!confirmEl) return

    if (pendingDeleteComment) {
      if (!confirmEl.open) {
        confirmEl.showModal()
      }
    } else if (confirmEl.open) {
      confirmEl.close()
    }
  }, [pendingDeleteComment])

  // Fallback for browsers without native <dialog closedby="any"> support (e.g. Safari)
  useEffect(() => {
    if (!isOpen || !dialogEl) return
    if ('closedBy' in HTMLDialogElement.prototype) return

    const isOutside = (e: PointerEvent) => {
      const r = dialogEl.getBoundingClientRect()
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom
    }

    let pressedOutside = false

    const handlePointerDown = (e: PointerEvent) => {
      if (confirmDialogRef.current?.open) {
        pressedOutside = false
        return
      }
      pressedOutside = isOutside(e)
    }

    const handlePointerUp = (e: PointerEvent) => {
      if (confirmDialogRef.current?.open) {
        pressedOutside = false
        return
      }
      if (pressedOutside && isOutside(e) && dialogEl.open) {
        dialogEl.close()
      }
      pressedOutside = false
    }

    dialogEl.addEventListener('pointerdown', handlePointerDown)
    dialogEl.addEventListener('pointerup', handlePointerUp)
    return () => {
      dialogEl.removeEventListener('pointerdown', handlePointerDown)
      dialogEl.removeEventListener('pointerup', handlePointerUp)
    }
  }, [isOpen, dialogEl])

  const handleMainClose = (e: React.SyntheticEvent<HTMLDialogElement>) => {
    if (e.target !== dialogRef.current) {
      return
    }
    setPendingDeleteComment(null)
    onClose()
  }

  const handleConfirmClose = (e: React.SyntheticEvent<HTMLDialogElement>) => {
    e.stopPropagation()
    const confirmEl = confirmDialogRef.current
    const returnValue = confirmEl?.returnValue ?? ''
    if (confirmEl) {
      confirmEl.returnValue = ''
    }
    const target = pendingDeleteComment
    setPendingDeleteComment(null)
    if (returnValue === 'delete' && target) {
      deleteMutation.mutate({ taskId, commentId: target.id })
    }
  }

  const handleOpenFullTab = () => {
    if (!onOpenFullCommentsTab) return
    const targetSubtaskId = initialSubtaskId
    dialogRef.current?.close()
    onOpenFullCommentsTab(targetSubtaskId)
  }

  return (
    <dialog
      ref={setDialogRef}
      aria-labelledby={headingId}
      onClose={handleMainClose}
      className="app-modal-dialog w-[min(42rem,calc(100vw-1.5rem))] max-h-[86vh] animate-scale-in"
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl flex flex-col max-h-[86vh] overflow-hidden text-slate-900 dark:text-slate-100">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/70 shrink-0">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1
                id={headingId}
                className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5"
              >
                <i className="pi pi-comments text-indigo-500 dark:text-indigo-400 text-xs" />
                <span>{t('taskDrawer.commentsTitle')}</span>
              </h1>
              <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-md bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                {t('taskDrawer.taskIdBadge', { id: taskId })}
              </span>
            </div>

            {activeSubtaskInfo ? (
              <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800/60 max-w-full">
                <i className="pi pi-check-square text-[9px] shrink-0" />
                <span className="truncate">
                  #{activeSubtaskInfo.index + 1} {activeSubtaskInfo.subtask.title}
                </span>
              </div>
            ) : (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate" title={taskTitle}>
                {taskTitle}
              </p>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {onOpenFullCommentsTab && (
              <button
                type="button"
                onClick={handleOpenFullTab}
                className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-indigo-400 hover:text-indigo-600 dark:hover:text-indigo-400 text-[11px] font-medium text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
              >
                <i className="pi pi-external-link text-[9px]" />
                <span>{t('taskDrawer.openFullCommentsTab')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label={t('common.close')}
              title={t('common.close')}
              className="p-1.5 rounded-lg hover:bg-slate-200/60 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
            >
              <i className="pi pi-times text-sm" />
            </button>
          </div>
        </div>

        {/* Scrollable Comments Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {isOpen && (
            <TaskCommentsPanel
              key={`${taskId}-${initialSubtaskId ?? 'general'}`}
              taskId={taskId}
              subtasks={subtasks}
              initialSubtaskId={initialSubtaskId}
              scopedSubtaskId={initialSubtaskId}
              autoFocusInput
              dropdownAppendTo={dialogEl ?? 'self'}
              onRequestDeleteComment={(comment) => setPendingDeleteComment(comment)}
            />
          )}
        </div>
      </div>

      {/* Nested Native <dialog> for Delete Comment Confirmation (stays above TaskCommentModal in top layer) */}
      <dialog
        ref={confirmDialogRef}
        aria-labelledby={deleteHeadingId}
        onCancel={(e) => e.stopPropagation()}
        onClose={handleConfirmClose}
        className="app-modal-dialog w-[min(26rem,calc(100vw-2rem))] animate-scale-in"
        {...({ closedby: 'closerequest' } as Record<string, string>)}
      >
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden text-slate-900 dark:text-slate-100">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/70">
            <h1
              id={deleteHeadingId}
              className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2"
            >
              <i className="pi pi-trash text-rose-500 text-xs" />
              <span>{t('taskDrawer.deleteCommentConfirmHeader')}</span>
            </h1>
          </div>

          <div className="px-5 py-4 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {t('taskDrawer.deleteCommentConfirmMessage')}
          </div>

          <form
            method="dialog"
            className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/70 flex items-center justify-end gap-2"
          >
            <button
              type="submit"
              value="cancel"
              autoFocus
              className="px-3.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              value="delete"
              className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white shadow-xs transition-colors cursor-pointer"
            >
              {t('common.delete')}
            </button>
          </form>
        </div>
      </dialog>
    </dialog>
  )
}
