import { Dropdown } from 'primereact/dropdown'
import { InputTextarea } from 'primereact/inputtextarea'
import React, { useEffect, useId, useMemo, useState } from 'react'

import { getLocalizedErrorMessage } from '@/api'
import { confirmDialog, FlexMarkdownView, TimelineSkeleton } from '@/components'
import {
  useCreateTaskComment,
  useDeleteTaskComment,
  useResolveTaskComment,
  useTaskComments,
  useUpdateTaskComment
} from '@/hooks'
import { useTranslation } from '@/i18n'
import type { Subtask, TaskComment } from '@/types'

interface TaskCommentsPanelProps {
  taskId: number
  subtasks: Subtask[]
  initialSubtaskId?: number | null
  onClearInitialSubtask?: () => void
  scopedSubtaskId?: number | null
  autoFocusInput?: boolean
  dropdownAppendTo?: HTMLElement | 'self'
  onRequestDeleteComment?: (comment: TaskComment) => void
  onSelectSubtask?: (subtaskId: number) => void
}

type CommentFilter = 'all' | 'open' | 'resolved'
type CommentScopeMode = 'subtask' | 'all'

export const TaskCommentsPanel: React.FC<TaskCommentsPanelProps> = ({
  taskId,
  subtasks,
  initialSubtaskId = null,
  onClearInitialSubtask,
  scopedSubtaskId = null,
  autoFocusInput = false,
  dropdownAppendTo,
  onRequestDeleteComment,
  onSelectSubtask
}) => {
  const { t, locale } = useTranslation()
  const subtaskSelectId = useId()
  const commentInputId = useId()

  const { data: comments = [], isLoading } = useTaskComments(taskId)
  const createMutation = useCreateTaskComment()
  const updateMutation = useUpdateTaskComment()
  const resolveMutation = useResolveTaskComment()
  const deleteMutation = useDeleteTaskComment()

  const [newContent, setNewContent] = useState('')
  const [selectedSubtaskId, setSelectedSubtaskId] = useState<number | null>(initialSubtaskId)
  const [scopeMode, setScopeMode] = useState<CommentScopeMode>(
    scopedSubtaskId !== null ? 'subtask' : 'all'
  )
  const [filter, setFilter] = useState<CommentFilter>('all')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editingContent, setEditingContent] = useState('')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    if (initialSubtaskId !== null) {
      setSelectedSubtaskId(initialSubtaskId)
    }
  }, [initialSubtaskId])

  useEffect(() => {
    setScopeMode(scopedSubtaskId !== null ? 'subtask' : 'all')
  }, [scopedSubtaskId])

  const subtaskOptions = useMemo(
    () => [
      { label: t('taskDrawer.noSubtaskLink'), value: null as number | null },
      ...subtasks.map((st, idx) => ({
        label: `#${idx + 1} ${st.title}`,
        value: st.id as number | null
      }))
    ],
    [subtasks, t]
  )

  const subtaskScopedCount = useMemo(
    () =>
      scopedSubtaskId !== null ? comments.filter((c) => c.subtask_id === scopedSubtaskId).length : 0,
    [comments, scopedSubtaskId]
  )

  const scopedComments = useMemo(() => {
    if (scopedSubtaskId !== null && scopeMode === 'subtask') {
      return comments.filter((c) => c.subtask_id === scopedSubtaskId)
    }
    return comments
  }, [comments, scopedSubtaskId, scopeMode])

  const openCount = useMemo(
    () => scopedComments.filter((c) => !c.is_resolved).length,
    [scopedComments]
  )
  const resolvedCount = useMemo(
    () => scopedComments.filter((c) => c.is_resolved).length,
    [scopedComments]
  )

  const filteredComments = useMemo(() => {
    if (filter === 'open') return scopedComments.filter((c) => !c.is_resolved)
    if (filter === 'resolved') return scopedComments.filter((c) => c.is_resolved)
    return scopedComments
  }, [scopedComments, filter])

  const submitNewComment = async () => {
    if (!newContent.trim() || createMutation.isPending) return
    setErrorMsg(null)
    try {
      await createMutation.mutateAsync({
        taskId,
        content: newContent.trim(),
        subtaskId: selectedSubtaskId
      })
      setNewContent('')
      if (scopedSubtaskId === null && onClearInitialSubtask) {
        onClearInitialSubtask()
      }
    } catch (err) {
      setErrorMsg(getLocalizedErrorMessage(err, t))
    }
  }

  const handleSubmitNew = async (e: React.FormEvent) => {
    e.preventDefault()
    await submitNewComment()
  }

  const handleStartEdit = (comment: TaskComment) => {
    setErrorMsg(null)
    setEditingId(comment.id)
    setEditingContent(comment.content)
  }

  const handleCancelEdit = () => {
    setEditingId(null)
    setEditingContent('')
  }

  const handleSaveEdit = async (commentId: number) => {
    if (!editingContent.trim() || updateMutation.isPending) return
    setErrorMsg(null)
    try {
      await updateMutation.mutateAsync({
        taskId,
        commentId,
        content: editingContent.trim()
      })
      setEditingId(null)
      setEditingContent('')
    } catch (err) {
      setErrorMsg(getLocalizedErrorMessage(err, t))
    }
  }

  const handleDelete = (comment: TaskComment) => {
    if (onRequestDeleteComment) {
      onRequestDeleteComment(comment)
      return
    }
    confirmDialog({
      header: t('taskDrawer.deleteCommentConfirmHeader'),
      message: t('taskDrawer.deleteCommentConfirmMessage'),
      icon: 'pi pi-trash text-rose-500',
      defaultFocus: 'reject',
      acceptClassName: 'p-button-danger',
      acceptLabel: t('common.delete'),
      rejectLabel: t('common.cancel'),
      accept: () => {
        deleteMutation.mutate({ taskId, commentId: comment.id })
      }
    })
  }

  const formatTimestamp = (dateStr: string) => {
    const d = new Date(dateStr)
    const now = new Date()
    const diffSec = Math.floor((now.getTime() - d.getTime()) / 1000)

    if (diffSec < 60) return t('taskDrawer.justNow')
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m`
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h`

    return d.toLocaleDateString(locale === 'id' ? 'id-ID' : 'en-US', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const emptyMessage =
    scopedSubtaskId !== null && scopeMode === 'subtask' && scopedComments.length === 0
      ? t('taskDrawer.commentModalSubtaskEmpty')
      : comments.length === 0
        ? t('taskDrawer.commentsEmpty')
        : t('taskDrawer.commentsEmptyFiltered')

  return (
    <div className="space-y-4">
      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-400"
        >
          <i className="pi pi-exclamation-circle text-sm mt-0.5 shrink-0" />
          <span className="flex-1 font-medium leading-relaxed">{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            aria-label={t('common.close')}
            className="text-rose-500/70 hover:text-rose-500 cursor-pointer"
          >
            <i className="pi pi-times text-xs" />
          </button>
        </div>
      )}

      {/* New Comment Form */}
      <div className="rounded-xl border border-indigo-200/80 dark:border-indigo-500/30 bg-indigo-50/50 dark:bg-indigo-950/20 p-3.5 shadow-xs">
        <form onSubmit={handleSubmitNew} className="space-y-3">
          {subtasks.length > 0 && (
            <div>
              <label
                htmlFor={subtaskSelectId}
                className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
              >
                {t('taskDrawer.linkSubtaskOptional')}
              </label>
              <Dropdown
                inputId={subtaskSelectId}
                value={selectedSubtaskId}
                options={subtaskOptions}
                onChange={(e) => {
                  const nextVal = (e.value as number | null) ?? null
                  setSelectedSubtaskId(nextVal)
                  if (nextVal === null && onClearInitialSubtask) {
                    onClearInitialSubtask()
                  }
                }}
                showClear={selectedSubtaskId !== null}
                filter={subtasks.length > 5}
                placeholder={t('taskDrawer.noSubtaskLink')}
                appendTo={dropdownAppendTo ?? document.body}
                className="w-full"
              />
            </div>
          )}

          <div>
            <label htmlFor={commentInputId} className="sr-only">
              {t('taskDrawer.commentsTitle')}
            </label>
            <InputTextarea
              id={commentInputId}
              rows={3}
              autoResize
              autoFocus={autoFocusInput}
              value={newContent}
              onChange={(e) => setNewContent(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                  e.preventDefault()
                  void submitNewComment()
                }
              }}
              placeholder={t('taskDrawer.commentPlaceholder')}
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] text-slate-400 dark:text-slate-500">
              {t('taskDrawer.commentShortcutHint')}
            </span>
            <button
              type="submit"
              disabled={createMutation.isPending || !newContent.trim()}
              className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-xs font-semibold text-white shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {createMutation.isPending ? (
                <i className="pi pi-spin pi-spinner text-[10px]" />
              ) : (
                <i className="pi pi-send text-[10px]" />
              )}
              <span>
                {createMutation.isPending
                  ? t('taskDrawer.postingComment')
                  : t('taskDrawer.postCommentBtn')}
              </span>
            </button>
          </div>
        </form>
      </div>

      {/* Subtask Scope Toggle (when opened scoped to a specific subtask) */}
      {scopedSubtaskId !== null && (
        <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-900/80 p-0.5 text-[11px] font-medium">
          <button
            type="button"
            onClick={() => setScopeMode('subtask')}
            className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
              scopeMode === 'subtask'
                ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 font-semibold shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {t('taskDrawer.commentModalScopeSubtask')} ({subtaskScopedCount})
          </button>
          <button
            type="button"
            onClick={() => setScopeMode('all')}
            className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
              scopeMode === 'all'
                ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 font-semibold shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {t('taskDrawer.commentModalScopeAll')} ({comments.length})
          </button>
        </div>
      )}

      {/* Filter & Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div>
          <h4 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            {t('taskDrawer.commentsTitle')}
          </h4>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {t('taskDrawer.commentsSubtitle')}
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-900/80 p-0.5 text-[11px] font-medium">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
              filter === 'all'
                ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 font-semibold shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {t('taskDrawer.filterAllComments')} ({scopedComments.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('open')}
            className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
              filter === 'open'
                ? 'bg-white dark:bg-slate-800 text-amber-600 dark:text-amber-400 font-semibold shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {t('taskDrawer.filterOpenComments')} ({openCount})
          </button>
          <button
            type="button"
            onClick={() => setFilter('resolved')}
            className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
              filter === 'resolved'
                ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 font-semibold shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {t('taskDrawer.filterResolvedComments')} ({resolvedCount})
          </button>
        </div>
      </div>

      {/* Comments List */}
      {isLoading ? (
        <div className="py-4">
          <TimelineSkeleton count={3} />
        </div>
      ) : filteredComments.length === 0 ? (
        <div className="p-8 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30">
          <i className="pi pi-comments text-2xl text-slate-300 dark:text-slate-600 mb-2" />
          <p className="text-xs text-slate-500 dark:text-slate-400">{emptyMessage}</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredComments.map((comment) => {
            const isEditingThis = editingId === comment.id
            const linkedSubtaskLabel =
              comment.subtask_title ||
              (comment.subtask_id
                ? subtasks.find((s) => s.id === comment.subtask_id)?.title
                : undefined)

            return (
              <div
                key={comment.id}
                className={`rounded-xl border p-3.5 shadow-xs transition-colors ${
                  comment.is_resolved
                    ? 'border-emerald-200/70 dark:border-emerald-900/50 bg-emerald-50/30 dark:bg-emerald-950/15 opacity-80'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    {linkedSubtaskLabel &&
                      (onSelectSubtask && comment.subtask_id ? (
                        <button
                          type="button"
                          onClick={() => onSelectSubtask(comment.subtask_id!)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 max-w-[260px] truncate transition-colors cursor-pointer"
                        >
                          <i className="pi pi-check-square text-[9px] shrink-0" />
                          <span className="truncate">{linkedSubtaskLabel}</span>
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800/60 max-w-[260px] truncate">
                          <i className="pi pi-check-square text-[9px] shrink-0" />
                          <span className="truncate">{linkedSubtaskLabel}</span>
                        </span>
                      ))}
                    {comment.is_resolved && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/60">
                        <i className="pi pi-check-circle text-[9px]" />
                        <span>{t('taskDrawer.commentResolvedBadge')}</span>
                      </span>
                    )}
                    <time
                      dateTime={comment.created_at}
                      className="text-[10px] text-slate-400 dark:text-slate-500 font-mono"
                    >
                      {formatTimestamp(comment.created_at)}
                    </time>
                  </div>

                  {!isEditingThis && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={resolveMutation.isPending}
                        onClick={() =>
                          resolveMutation.mutate({
                            taskId,
                            commentId: comment.id,
                            isResolved: !comment.is_resolved
                          })
                        }
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer ${
                          comment.is_resolved
                            ? 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                            : 'border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50'
                        }`}
                      >
                        <i
                          className={`pi ${comment.is_resolved ? 'pi-undo' : 'pi-check'} text-[9px]`}
                        />
                        <span>
                          {comment.is_resolved
                            ? t('taskDrawer.reopenComment')
                            : t('taskDrawer.resolveComment')}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleStartEdit(comment)}
                        title={t('taskDrawer.editComment')}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 transition-colors cursor-pointer"
                      >
                        <i className="pi pi-pencil text-[10px]" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDelete(comment)}
                        title={t('taskDrawer.deleteCommentTooltip')}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer"
                      >
                        <i className="pi pi-trash text-[10px]" />
                      </button>
                    </div>
                  )}
                </div>

                {isEditingThis ? (
                  <div className="space-y-2 pt-1">
                    <InputTextarea
                      rows={3}
                      autoResize
                      autoFocus
                      value={editingContent}
                      onChange={(e) => setEditingContent(e.target.value)}
                      onKeyDown={(e) => {
                        if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                          e.preventDefault()
                          void handleSaveEdit(comment.id)
                        }
                      }}
                    />
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={handleCancelEdit}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        {t('common.cancel')}
                      </button>
                      <button
                        type="button"
                        disabled={updateMutation.isPending || !editingContent.trim()}
                        onClick={() => void handleSaveEdit(comment.id)}
                        className="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-xs font-semibold text-white cursor-pointer"
                      >
                        {t('common.save')}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className={comment.is_resolved ? 'text-slate-500 dark:text-slate-400' : ''}>
                    <FlexMarkdownView content={comment.content} compact />
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
