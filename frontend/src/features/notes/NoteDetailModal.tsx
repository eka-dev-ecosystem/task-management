import React, { useCallback, useEffect, useId, useRef, useState } from 'react'

import { FlexMarkdownView } from '@/components'
import { useTranslation } from '@/i18n'
import type { Note } from '@/types'

interface NoteDetailModalProps {
  note: Note | null
  onClose: () => void
  onEdit: (note: Note) => void
  onTogglePin: (note: Note) => void
  onConvertToTask: (note: Note) => void
  onDelete: (id: number) => Promise<void> | void
  onTagClick?: (tag: string) => void
  onOpenTask?: (taskId: number) => void
  isDeleting?: boolean
}

const DOT_COLORS: Record<string, string> = {
  default: 'bg-slate-400 dark:bg-slate-500',
  indigo: 'bg-indigo-500',
  purple: 'bg-purple-500',
  blue: 'bg-blue-500',
  green: 'bg-emerald-500',
  amber: 'bg-amber-500',
  rose: 'bg-rose-500'
}

export const NoteDetailModal: React.FC<NoteDetailModalProps> = ({
  note,
  onClose,
  onEdit,
  onTogglePin,
  onConvertToTask,
  onDelete,
  onTagClick,
  onOpenTask,
  isDeleting = false
}) => {
  const { t, locale } = useTranslation()
  const headingId = useId()
  const deleteHeadingId = useId()

  const dialogRef = useRef<HTMLDialogElement | null>(null)
  const confirmDialogRef = useRef<HTMLDialogElement | null>(null)
  const [dialogEl, setDialogEl] = useState<HTMLDialogElement | null>(null)
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const copyTimerRef = useRef<number | null>(null)

  const isOpen = note !== null

  const setDialogRef = useCallback((node: HTMLDialogElement | null) => {
    dialogRef.current = node
    setDialogEl(node)
  }, [])

  // Cleanup copy feedback timer on unmount
  useEffect(() => () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current)
      }
    }, [])

  // Reset copy state whenever a different note is opened
  useEffect(() => {
    setCopied(false)
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current)
      copyTimerRef.current = null
    }
  }, [note?.id])

  // Sync main native <dialog> open/close state with note presence
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    if (isOpen) {
      if (!dialog.open) {
        dialog.showModal()
      }
    } else {
      setIsConfirmOpen(false)
      if (confirmDialogRef.current?.open) {
        confirmDialogRef.current.close()
      }
      if (dialog.open) {
        dialog.close()
      }
    }
  }, [isOpen])

  // Sync nested delete confirmation <dialog>
  useEffect(() => {
    const confirmEl = confirmDialogRef.current
    if (!confirmEl) return

    if (isConfirmOpen && isOpen) {
      if (!confirmEl.open) {
        confirmEl.showModal()
      }
    } else if (confirmEl.open) {
      confirmEl.close()
    }
  }, [isConfirmOpen, isOpen])

  // Safari / older browser fallback for <dialog closedby="any">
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
    setIsConfirmOpen(false)
    onClose()
  }

  const handleConfirmClose = async (e: React.SyntheticEvent<HTMLDialogElement>) => {
    e.stopPropagation()
    const confirmEl = confirmDialogRef.current
    const returnValue = confirmEl?.returnValue ?? ''
    if (confirmEl) {
      confirmEl.returnValue = ''
    }
    const targetId = note?.id
    setIsConfirmOpen(false)
    if (returnValue === 'delete' && targetId !== undefined) {
      await onDelete(targetId)
    }
  }

  const handleCopyContent = async () => {
    if (!note) return
    const textToCopy = note.content?.trim() || note.title
    if (!textToCopy) return
    try {
      await navigator.clipboard.writeText(textToCopy)
      setCopied(true)
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current)
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false)
        copyTimerRef.current = null
      }, 1800)
    } catch {
      // Clipboard API may be unavailable in insecure contexts
    }
  }

  const dotColor = note ? DOT_COLORS[note.color] || DOT_COLORS.default : DOT_COLORS.default
  const rawDate = note?.updated_at || note?.created_at
  const formattedDate = rawDate
    ? new Date(rawDate).toLocaleDateString(locale === 'id' ? 'id-ID' : 'en-US', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      })
    : null

  return (
    <dialog
      ref={setDialogRef}
      aria-labelledby={headingId}
      onClose={handleMainClose}
      className="app-modal-dialog w-[min(48rem,calc(100vw-1.5rem))] max-h-[90vh] animate-scale-in"
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      {note && (
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl flex flex-col max-h-[90vh] overflow-hidden text-slate-900 dark:text-slate-100">
          {/* Header */}
          <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/70 shrink-0">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${dotColor}`} />
              {note.type === 'knowledge' ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20">
                  <i className="pi pi-book text-[9px]" /> {t('notes.typeKnowledge')}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 border border-indigo-500/20">
                  <i className="pi pi-bolt text-[9px]" /> {t('notes.typeActionable')}
                </span>
              )}
              {note.is_pinned && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25">
                  <i className="pi pi-bookmark-fill text-[9px]" /> {t('noteDetail.pinnedBadge')}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {Boolean(note.content?.trim() || note.title) && (
                <button
                  type="button"
                  onClick={handleCopyContent}
                  title={copied ? t('noteDetail.copiedContent') : t('noteDetail.copyContent')}
                  aria-label={copied ? t('noteDetail.copiedContent') : t('noteDetail.copyContent')}
                  className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 text-[11px] font-medium transition-colors cursor-pointer"
                >
                  <i
                    className={`pi ${copied ? 'pi-check text-emerald-500' : 'pi-copy'} text-xs`}
                  />
                  <span className="hidden sm:inline">
                    {copied ? t('noteDetail.copiedContent') : t('noteDetail.copyContent')}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => onTogglePin(note)}
                title={note.is_pinned ? t('notes.unpin') : t('notes.pin')}
                aria-label={note.is_pinned ? t('notes.unpin') : t('notes.pin')}
                className={`p-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer ${
                  note.is_pinned
                    ? 'text-amber-500 dark:text-amber-400'
                    : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                }`}
              >
                <i className={`pi ${note.is_pinned ? 'pi-bookmark-fill' : 'pi-bookmark'} text-xs`} />
              </button>

              <button
                type="button"
                onClick={() => onEdit(note)}
                title={t('common.edit')}
                aria-label={t('common.edit')}
                className="p-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer"
              >
                <i className="pi pi-pencil text-xs" />
              </button>

              <button
                type="button"
                onClick={() => setIsConfirmOpen(true)}
                disabled={isDeleting}
                title={t('common.delete')}
                aria-label={t('common.delete')}
                className="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/60 text-slate-400 hover:text-rose-500 dark:hover:text-rose-400 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <i className="pi pi-trash text-xs" />
              </button>

              <button
                type="button"
                onClick={() => dialogRef.current?.close()}
                title={t('common.close')}
                aria-label={t('common.close')}
                className="p-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
              >
                <i className="pi pi-times text-sm" />
              </button>
            </div>
          </div>

          {/* Scrollable Reader Body */}
          <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-4">
            <div className="space-y-2.5">
              <h2
                id={headingId}
                className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-snug break-words"
              >
                {note.title}
              </h2>

              {(formattedDate || (note.tags && note.tags.length > 0)) && (
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                  {formattedDate && (
                    <span className="inline-flex items-center gap-1">
                      <i className="pi pi-clock text-[10px]" />
                      {t('noteDetail.updatedAt', { date: formattedDate })}
                    </span>
                  )}

                  {note.tags && note.tags.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1">
                      {note.tags.map((tag) =>
                        onTagClick ? (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => onTagClick(tag)}
                            className="px-1.5 py-0.5 rounded-md font-mono text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700/60 hover:border-indigo-400 hover:text-indigo-600 dark:hover:text-indigo-300 transition-colors cursor-pointer"
                          >
                            #{tag}
                          </button>
                        ) : (
                          <span
                            key={tag}
                            className="px-1.5 py-0.5 rounded-md font-mono text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700/60"
                          >
                            #{tag}
                          </span>
                        )
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-slate-50/60 dark:bg-slate-950/40 p-4 sm:p-5 select-text">
              <FlexMarkdownView content={note.content} emptyText={t('noteDetail.emptyContent')} />
            </div>
          </div>

          {/* Footer Actions */}
          <div className="px-5 sm:px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/70 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div>
              {note.converted_task_id ? (
                onOpenTask ? (
                  <button
                    type="button"
                    onClick={() => onOpenTask(note.converted_task_id as number)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60 hover:border-emerald-400 transition-colors cursor-pointer"
                  >
                    <i className="pi pi-check-circle text-[11px]" />
                    <span>{t('noteDetail.viewTask', { id: note.converted_task_id })}</span>
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60">
                    <i className="pi pi-check text-[10px]" />
                    <span>{t('notes.converted', { id: note.converted_task_id })}</span>
                  </span>
                )
              ) : note.type === 'knowledge' ? (
                <span className="inline-flex items-center gap-1.5 text-xs text-slate-400 dark:text-slate-500 italic">
                  <i className="pi pi-lock text-[10px]" />
                  <span>{t('notes.howToStorage')}</span>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => onConvertToTask(note)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-indigo-600 dark:text-indigo-400 bg-indigo-50/80 dark:bg-indigo-950/50 border border-indigo-200/80 dark:border-indigo-800/60 hover:bg-indigo-100/80 dark:hover:bg-indigo-900/50 transition-colors cursor-pointer"
                >
                  <i className="pi pi-arrow-up-right text-[10px]" />
                  <span>{t('notes.convertToTask')}</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => dialogRef.current?.close()}
                className="px-3.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                {t('common.close')}
              </button>
              <button
                type="button"
                onClick={() => onEdit(note)}
                className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
              >
                <i className="pi pi-pencil text-[10px]" />
                <span>{t('noteDetail.editNote')}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Nested Native <dialog> for Delete Note Confirmation (stays above NoteDetailModal in top layer) */}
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
              <span>{t('notes.deleteConfirmHeader')}</span>
            </h1>
          </div>

          <div className="px-5 py-4 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {t('notes.deleteConfirmMessage')}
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
              disabled={isDeleting}
              className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white shadow-xs disabled:opacity-50 transition-colors cursor-pointer"
            >
              {t('common.delete')}
            </button>
          </form>
        </div>
      </dialog>
    </dialog>
  )
}
