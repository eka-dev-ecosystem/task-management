import { Calendar } from 'primereact/calendar'
import { Checkbox } from 'primereact/checkbox'
import { Chips } from 'primereact/chips'
import { Dropdown } from 'primereact/dropdown'
import { InputNumber } from 'primereact/inputnumber'
import { InputSwitch } from 'primereact/inputswitch'
import { InputText } from 'primereact/inputtext'
import { InputTextarea } from 'primereact/inputtextarea'
import { SelectButton } from 'primereact/selectbutton'
import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'

import { getLocalizedErrorMessage } from '@/api'
import { confirmDialog, FlexMarkdownEditor, FlexMarkdownView } from '@/components'
import { TaskReminderSection } from '@/features/reminder'
import { SubtaskDetailPanel } from '@/features/tasks/SubtaskDetailPanel'
import { TaskActivityTimeline } from '@/features/tasks/TaskActivityTimeline'
import { TaskCommentModal } from '@/features/tasks/TaskCommentModal'
import { TaskCommentsPanel } from '@/features/tasks/TaskCommentsPanel'
import {
  getPriorityBadgeMeta,
  getPriorityOptions,
  getProjectOptions,
  getStatusOptions,
  priorityOptionTemplate,
  projectOptionTemplate,
  statusOptionTemplate
} from '@/features/tasks/TaskFormOptionTemplates'
import {
  useAddSubtask,
  useDeleteSubtask,
  useDeleteTask,
  useLogProgress,
  useProjects,
  useReorderSubtasks,
  useTask,
  useTaskComments,
  useToggleFocus,
  useToggleSubtask,
  useUpdateSubtask,
  useUpdateTask
} from '@/hooks'
import { useTranslation } from '@/i18n'
import { useTaskStore } from '@/stores'
import type { RecurrencePattern, Subtask, TaskPriority, TaskStatus } from '@/types'
import { getSmartDueDate } from '@/utils'

interface SubtaskItemRowProps {
  subtask: Subtask
  index: number
  total: number
  isDragging?: boolean
  dropPosition?: 'above' | 'below' | null
  onDragStart: () => void
  onDragOver: (e: React.DragEvent<HTMLDivElement>) => void
  onDrop: (e: React.DragEvent<HTMLDivElement>) => void
  onDragEnd: () => void
  onMoveUp: () => void
  onMoveDown: () => void
  onOpenDetail: () => void
  onOpenComments: () => void
  openCommentsCount?: number
  onToggle: (completed: boolean) => void
  onToggleCancel: (cancelled: boolean) => void
  onDelete: (id: number, title: string) => void
}

const SubtaskItemRow: React.FC<SubtaskItemRowProps> = ({
  subtask,
  index,
  total,
  isDragging = false,
  dropPosition = null,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  onMoveUp,
  onMoveDown,
  onOpenDetail,
  onOpenComments,
  openCommentsCount = 0,
  onToggle,
  onToggleCancel,
  onDelete
}) => {
  const { t, locale } = useTranslation()
  const canReorder = total > 1

  const formattedDueDate = subtask.due_date
    ? new Date(subtask.due_date).toLocaleDateString(locale === 'id' ? 'id-ID' : 'en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      })
    : null

  return (
    <div
      draggable={canReorder}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
      onClick={onOpenDetail}
      className={`group relative rounded-xl border bg-slate-50/70 dark:bg-slate-950/60 hover:bg-indigo-50/40 dark:hover:bg-slate-900/90 border-slate-200 dark:border-slate-800/80 hover:border-indigo-300 dark:hover:border-indigo-800/80 transition-all duration-150 cursor-pointer ${
        isDragging ? 'opacity-40 scale-[0.99] border-dashed border-indigo-400' : ''
      } ${dropPosition === 'above' ? 'ring-2 ring-indigo-500/30 border-t-2 border-t-indigo-500' : ''} ${
        dropPosition === 'below' ? 'ring-2 ring-indigo-500/30 border-b-2 border-b-indigo-500' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2 p-3 text-xs">
        <div className="flex items-start gap-2 flex-1 min-w-0">
          {canReorder && (
            <span
              onClick={(e) => e.stopPropagation()}
              data-pr-tooltip={t('taskDrawer.dragToReorder')}
              className="mt-0.5 px-0.5 text-slate-300 dark:text-slate-600 group-hover:text-slate-500 dark:group-hover:text-slate-400 cursor-grab active:cursor-grabbing shrink-0"
              aria-label={t('taskDrawer.dragToReorder')}
            >
              <i className="pi pi-bars text-[10px]" />
            </span>
          )}
          <div onClick={(e) => e.stopPropagation()} className="mt-0.5 shrink-0">
            <Checkbox
              checked={subtask.is_completed}
              onChange={(e) => {
                if (subtask.is_cancelled) {
                  onToggle(true)
                } else {
                  onToggle(Boolean(e.checked))
                }
              }}
            />
          </div>
          <div className="flex-1 min-w-0 space-y-1">
            <span
              className={`block break-words leading-relaxed text-xs sm:text-sm transition-colors ${
                subtask.is_completed || subtask.is_cancelled
                  ? 'line-through text-slate-400 dark:text-slate-500'
                  : 'text-slate-800 dark:text-slate-200 font-medium group-hover:text-indigo-700 dark:group-hover:text-indigo-300'
              }`}
            >
              {subtask.title}
            </span>

            {/* Compact Badges: Mandatory, Skipped, Due Date, Has Notes, Open Comments */}
            {(subtask.is_skippable === false ||
              subtask.is_cancelled ||
              formattedDueDate ||
              subtask.description ||
              openCommentsCount > 0) && (
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                {subtask.is_skippable === false && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border border-rose-200/50 dark:border-rose-800/50">
                    <i className="pi pi-lock text-[9px]" />
                    {t('taskDrawer.subtaskMandatory')}
                  </span>
                )}

                {subtask.is_cancelled && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 border border-amber-200/50 dark:border-amber-800/50">
                    <i className="pi pi-ban text-[9px]" />
                    {t('taskDrawer.subtaskSkipped')}
                  </span>
                )}

                {formattedDueDate && (
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium ${
                      subtask.is_completed || subtask.is_cancelled
                        ? 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                        : 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-200/50 dark:border-indigo-800/50'
                    }`}
                  >
                    <i className="pi pi-calendar text-[9px]" />
                    {formattedDueDate}
                  </span>
                )}

                {subtask.description && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] bg-slate-200/60 dark:bg-slate-800 text-slate-600 dark:text-slate-400 group-hover:bg-indigo-100/70 dark:group-hover:bg-indigo-950/70 group-hover:text-indigo-600 dark:group-hover:text-indigo-300 transition-colors">
                    <i className="pi pi-file-edit text-[9px]" />
                    <span>{t('taskDrawer.subtaskHasNotes')}</span>
                  </span>
                )}

                {openCommentsCount > 0 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      onOpenComments()
                    }}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200/60 dark:border-amber-800/60 hover:bg-amber-100 dark:hover:bg-amber-900/60 transition-colors cursor-pointer"
                  >
                    <i className="pi pi-comment text-[9px]" />
                    <span>{openCommentsCount}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Quick Actions + Reorder Arrows + Drill-down Chevron */}
        <div
          className="flex items-center gap-0.5 shrink-0 pt-0.5"
          onClick={(e) => e.stopPropagation()}
        >
          {canReorder && (
            <div className="flex items-center gap-0.5 opacity-70 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity mr-0.5">
              <button
                type="button"
                disabled={index === 0}
                onClick={onMoveUp}
                data-pr-tooltip={t('taskDrawer.moveSubtaskUp')}
                className="p-1 rounded-md text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <i className="pi pi-arrow-up text-[9px]" />
              </button>
              <button
                type="button"
                disabled={index === total - 1}
                onClick={onMoveDown}
                data-pr-tooltip={t('taskDrawer.moveSubtaskDown')}
                className="p-1 rounded-md text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <i className="pi pi-arrow-down text-[9px]" />
              </button>
            </div>
          )}
          <button
            type="button"
            disabled={subtask.is_skippable === false}
            onClick={() => onToggleCancel(!subtask.is_cancelled)}
            data-pr-tooltip={
              subtask.is_skippable === false
                ? t('taskDrawer.subtaskNotSkippableTooltip')
                : subtask.is_cancelled
                  ? t('taskDrawer.unskipSubtask')
                  : t('taskDrawer.skipSubtask')
            }
            className={`p-1.5 rounded-lg border text-xs transition-colors ${
              subtask.is_skippable === false
                ? 'opacity-40 cursor-not-allowed border-transparent text-slate-300 dark:text-slate-600'
                : subtask.is_cancelled
                  ? 'bg-amber-50 dark:bg-amber-950 border-amber-200 dark:border-amber-800 text-amber-600 dark:text-amber-400 cursor-pointer'
                  : 'border-transparent text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/50 cursor-pointer'
            }`}
          >
            <i className={`pi ${subtask.is_cancelled ? 'pi-undo' : 'pi-ban'} text-[10px]`} />
          </button>
          <button
            type="button"
            onClick={onOpenComments}
            data-pr-tooltip={t('taskDrawer.addSubtaskCommentTooltip')}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              openCommentsCount > 0
                ? 'text-indigo-600 dark:text-indigo-400 bg-indigo-50/70 dark:bg-indigo-950/40'
                : 'text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50'
            }`}
          >
            <i className="pi pi-comment text-[10px]" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(subtask.id, subtask.title)}
            data-pr-tooltip={t('taskDrawer.deleteSubtaskTooltip')}
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer"
          >
            <i className="pi pi-trash text-[10px]" />
          </button>
          <button
            type="button"
            onClick={onOpenDetail}
            data-pr-tooltip={t('taskDrawer.openSubtaskDetailTooltip')}
            className="p-1.5 rounded-lg text-slate-400 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 group-hover:bg-indigo-50 dark:group-hover:bg-indigo-950/60 transition-colors cursor-pointer"
          >
            <i className="pi pi-chevron-right text-[10px]" />
          </button>
        </div>
      </div>
    </div>
  )
}

export const TaskDetailModal: React.FC = () => {
  const { selectedTask, isDrawerOpen, closeDrawer } = useTaskStore()
  const { t, locale } = useTranslation()

  const titleInputId = useId()
  const tagsInputId = useId()
  const statusSelectId = useId()
  const prioritySelectId = useId()
  const projectSelectId = useId()
  const dueDateId = useId()
  const intervalId = useId()
  const newSubtaskSkippableId = useId()

  const [activeTab, setActiveTab] = useState<'details' | 'comments' | 'activities'>('details')
  const [commentSubtaskId, setCommentSubtaskId] = useState<number | null>(null)
  const [isCommentModalOpen, setIsCommentModalOpen] = useState(false)
  const [commentModalSubtaskId, setCommentModalSubtaskId] = useState<number | null>(null)
  const [isEditing, setIsEditing] = useState(false)
  const [activeSubtaskId, setActiveSubtaskId] = useState<number | null>(null)
  const [isSubtaskEditing, setIsSubtaskEditing] = useState(false)

  // Collapsible lightweight actions in View Mode
  const [isAddSubtaskOpen, setIsAddSubtaskOpen] = useState(false)
  const [isLogProgressOpen, setIsLogProgressOpen] = useState(false)

  // Fetch live fresh task data & comments for the selected task
  const { data: queriedTask } = useTask(selectedTask?.id)
  const { data: taskComments = [], isFetched: commentsFetched } = useTaskComments(selectedTask?.id)
  const { data: projects = [] } = useProjects()
  const task = queriedTask || selectedTask

  const updateTaskMutation = useUpdateTask()
  const deleteTaskMutation = useDeleteTask()
  const toggleFocusMutation = useToggleFocus()
  const logProgressMutation = useLogProgress()
  const addSubtaskMutation = useAddSubtask()
  const toggleSubtaskMutation = useToggleSubtask()
  const updateSubtaskMutation = useUpdateSubtask()
  const deleteSubtaskMutation = useDeleteSubtask()
  const reorderSubtasksMutation = useReorderSubtasks()

  const [draggedSubtaskId, setDraggedSubtaskId] = useState<number | null>(null)
  const [dragOverSubtask, setDragOverSubtask] = useState<{
    id: number
    position: 'above' | 'below'
  } | null>(null)

  const [title, setTitle] = useState('')
  const [titleError, setTitleError] = useState<string | null>(null)
  const [description, setDescription] = useState('')
  const [tags, setTags] = useState<string[]>([])
  const [status, setStatus] = useState<TaskStatus>('todo')
  const [priority, setPriority] = useState<TaskPriority>('medium')
  const [dueDate, setDueDate] = useState<Date | null>(null)
  const [projectId, setProjectId] = useState<number | null>(null)
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('')
  const [newSubtaskDescription, setNewSubtaskDescription] = useState('')
  const [newSubtaskDueDate, setNewSubtaskDueDate] = useState<Date | null>(null)
  const [newSubtaskSkippable, setNewSubtaskSkippable] = useState(true)
  const [isAddingWithDetails, setIsAddingWithDetails] = useState(false)
  const [newProgressNote, setNewProgressNote] = useState('')
  const [isRecurring, setIsRecurring] = useState(false)
  const [recurrencePattern, setRecurrencePattern] = useState<RecurrencePattern>('daily')
  const [recurrenceInterval, setRecurrenceInterval] = useState<number>(1)
  const [recurrenceEndDate, setRecurrenceEndDate] = useState<Date | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const prevTaskIdRef = useRef<number | null>(null)
  const [isStatusUserModified, setIsStatusUserModified] = useState<boolean>(false)

  const statusOptions = useMemo(() => getStatusOptions(t, true), [t])
  const priorityOptions = useMemo(() => getPriorityOptions(t), [t])
  const projectOptions = useMemo(
    () => getProjectOptions(projects, t('taskDrawer.noProjectOption')),
    [projects, t]
  )
  const patternOptions = useMemo(
    () =>
      (['daily', 'weekdays', 'weekly', 'monthly'] as const).map((pat) => ({
        value: pat,
        label: t(`taskDrawer.patterns.${pat}`)
      })),
    [t]
  )

  const syncFieldsFromTask = useCallback((source: NonNullable<typeof task>) => {
    setIsStatusUserModified(false)
    setTitle(source.title)
    setTitleError(null)
    setErrorMsg(null)
    setDescription(source.description || '')
    setTags(Array.isArray(source.tags) ? source.tags : [])
    setStatus(source.status)
    setPriority(source.priority)
    setDueDate(source.due_date ? new Date(source.due_date) : null)
    setProjectId(source.project_id ?? null)
    setIsRecurring(source.is_recurring ?? false)
    setRecurrencePattern(source.recurrence_pattern || 'daily')
    setRecurrenceInterval(source.recurrence_interval || 1)
    setRecurrenceEndDate(source.recurrence_end_date ? new Date(source.recurrence_end_date) : null)
  }, [])

  // Reset tracking when modal is closed
  useEffect(() => {
    if (!isDrawerOpen) {
      prevTaskIdRef.current = null
      setIsStatusUserModified(false)
      setIsEditing(false)
      setActiveSubtaskId(null)
      setIsSubtaskEditing(false)
      setActiveTab('details')
      setCommentSubtaskId(null)
      setIsCommentModalOpen(false)
      setCommentModalSubtaskId(null)
      setIsAddSubtaskOpen(false)
      setIsLogProgressOpen(false)
      setNewSubtaskSkippable(true)
    }
  }, [isDrawerOpen])

  useEffect(() => {
    if (!task) return
    if (task.id !== prevTaskIdRef.current) {
      prevTaskIdRef.current = task.id
      setIsEditing(false)
      setActiveSubtaskId(null)
      setIsSubtaskEditing(false)
      setActiveTab('details')
      setCommentSubtaskId(null)
      setIsCommentModalOpen(false)
      setCommentModalSubtaskId(null)
      setIsAddSubtaskOpen(false)
      setIsLogProgressOpen(false)
      setNewProgressNote('')
      setNewSubtaskTitle('')
      setNewSubtaskDescription('')
      setNewSubtaskDueDate(null)
      setNewSubtaskSkippable(true)
      setIsAddingWithDetails(false)
      syncFieldsFromTask(task)
    } else if (!isEditing) {
      // Keep local fields synced with fresh SSE / background query updates while in View Mode
      syncFieldsFromTask(task)
    } else if (!isStatusUserModified && status !== task.status) {
      setStatus(task.status)
    }
  }, [task, isDrawerOpen, isEditing, status, isStatusUserModified, syncFieldsFromTask])

  const normalizedDraftTags = useMemo(
    () =>
      tags
        .map((tg) => tg.trim().toLowerCase())
        .filter((tg, idx, arr) => Boolean(tg) && arr.indexOf(tg) === idx),
    [tags]
  )
  const normalizedTaskTags = useMemo(
    () =>
      (task?.tags || [])
        .map((tg) => tg.trim().toLowerCase())
        .filter((tg, idx, arr) => Boolean(tg) && arr.indexOf(tg) === idx),
    [task?.tags]
  )
  const areTagsDirty =
    normalizedDraftTags.length !== normalizedTaskTags.length ||
    normalizedDraftTags.some((tg, i) => tg !== normalizedTaskTags[i])

  const isStatusDirty = isStatusUserModified && status !== task?.status

  const isDirty =
    Boolean(task) &&
    (title.trim() !== task!.title ||
      description !== (task!.description || '') ||
      areTagsDirty ||
      isStatusDirty ||
      priority !== task!.priority ||
      (dueDate ? dueDate.toISOString() : null) !==
        (task!.due_date ? new Date(task!.due_date).toISOString() : null) ||
      projectId !== (task!.project_id ?? null) ||
      isRecurring !== (task!.is_recurring ?? false) ||
      (isRecurring && recurrencePattern !== (task!.recurrence_pattern || 'daily')) ||
      (isRecurring && recurrenceInterval !== (task!.recurrence_interval || 1)) ||
      (isRecurring &&
        (recurrenceEndDate ? recurrenceEndDate.toISOString() : null) !==
          (task!.recurrence_end_date ? new Date(task!.recurrence_end_date).toISOString() : null)))

  const handleResetMain = useCallback(() => {
    if (!task) return
    syncFieldsFromTask(task)
  }, [task, syncFieldsFromTask])

  const handleEnterEdit = useCallback(() => {
    if (!task) return
    syncFieldsFromTask(task)
    setActiveTab('details')
    setIsEditing(true)
  }, [task, syncFieldsFromTask])

  const handleCancelEdit = useCallback(() => {
    handleResetMain()
    setIsEditing(false)
  }, [handleResetMain])

  const handleStatusChange = (newStatus: TaskStatus) => {
    setIsStatusUserModified(task ? newStatus !== task.status : true)
    setStatus(newStatus)
    setErrorMsg(null)
  }

  const handleTitleBlur = () => {
    if (!title.trim()) {
      setTitleError(t('taskDrawer.titleRequired'))
    } else {
      setTitleError(null)
    }
  }

  const handleClose = useCallback(() => {
    closeDrawer()
  }, [closeDrawer])

  const openQuickCommentModal = useCallback((subtaskId: number | null = null) => {
    setCommentModalSubtaskId(subtaskId)
    setIsCommentModalOpen(true)
  }, [])

  // Keyboard Escape listener: Subtask edit -> Subtask detail -> Task edit -> Close modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isDrawerOpen) {
        if (
          isCommentModalOpen ||
          document.querySelector('dialog[open], .p-confirm-dialog, .p-dropdown-panel, .p-datepicker')
        ) {
          return
        }
        if (activeSubtaskId !== null) {
          if (isSubtaskEditing) {
            setIsSubtaskEditing(false)
          } else {
            setActiveSubtaskId(null)
          }
        } else if (isEditing) {
          handleCancelEdit()
        } else {
          handleClose()
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [
    isDrawerOpen,
    isCommentModalOpen,
    activeSubtaskId,
    isSubtaskEditing,
    isEditing,
    handleCancelEdit,
    handleClose
  ])

  // Lock body scroll when modal is open
  useEffect(() => {
    if (isDrawerOpen) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => {
      document.body.style.overflow = ''
    }
  }, [isDrawerOpen])

  const handleSubmitMain = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    if (!task) return
    if (!title.trim()) {
      setTitleError(t('taskDrawer.titleRequired'))
      return
    }
    setTitleError(null)
    setErrorMsg(null)
    try {
      await updateTaskMutation.mutateAsync({
        id: task.id,
        payload: {
          title: title.trim(),
          description,
          tags: normalizedDraftTags,
          status,
          priority,
          due_date: isRecurring ? null : dueDate ? dueDate.toISOString() : null,
          project_id: projectId,
          is_recurring: isRecurring,
          recurrence_pattern: isRecurring ? recurrencePattern : null,
          recurrence_interval: isRecurring ? recurrenceInterval : null,
          recurrence_end_date:
            isRecurring && recurrenceEndDate ? recurrenceEndDate.toISOString() : null
        }
      })
      setIsStatusUserModified(false)
      setIsEditing(false)
    } catch (err) {
      setErrorMsg(getLocalizedErrorMessage(err, t))
    }
  }

  const handleDelete = () => {
    if (!task) return
    confirmDialog({
      header: t('taskDrawer.deleteTaskConfirmHeader'),
      message: t('taskDrawer.deleteTaskConfirmMessage'),
      icon: 'pi pi-exclamation-triangle text-rose-500',
      defaultFocus: 'reject',
      acceptClassName: 'p-button-danger',
      acceptLabel: t('common.delete'),
      rejectLabel: t('common.cancel'),
      accept: () => {
        deleteTaskMutation.mutate(task.id, {
          onSuccess: () => {
            closeDrawer()
          }
        })
      }
    })
  }

  const handleLogProgressSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!task || !newProgressNote.trim()) return
    setErrorMsg(null)
    try {
      await logProgressMutation.mutateAsync({
        id: task.id,
        payload: { progress_note: newProgressNote.trim() }
      })
      setNewProgressNote('')
      setIsLogProgressOpen(false)
    } catch (err) {
      setErrorMsg(getLocalizedErrorMessage(err, t))
    }
  }

  const handleAddSubtaskSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!task || !newSubtaskTitle.trim()) return
    setErrorMsg(null)
    try {
      await addSubtaskMutation.mutateAsync({
        taskId: task.id,
        title: newSubtaskTitle.trim(),
        description: newSubtaskDescription.trim(),
        dueDate: isRecurring ? null : newSubtaskDueDate ? newSubtaskDueDate.toISOString() : null,
        isSkippable: newSubtaskSkippable
      })
      setNewSubtaskTitle('')
      setNewSubtaskDescription('')
      setNewSubtaskDueDate(null)
      setNewSubtaskSkippable(true)
      setIsAddingWithDetails(false)
      setIsAddSubtaskOpen(false)
    } catch (err) {
      setErrorMsg(getLocalizedErrorMessage(err, t))
    }
  }

  const handleDeleteSubtask = (subtaskId: number, subtaskTitle: string) => {
    if (!task) return
    confirmDialog({
      header: t('taskDrawer.deleteSubtaskConfirmHeader'),
      message: t('taskDrawer.deleteSubtaskConfirmMessage', { title: subtaskTitle }),
      icon: 'pi pi-trash text-rose-500',
      defaultFocus: 'reject',
      acceptClassName: 'p-button-danger',
      acceptLabel: t('common.delete'),
      rejectLabel: t('common.cancel'),
      accept: () => {
        deleteSubtaskMutation.mutate(
          {
            taskId: task.id,
            subtaskId
          },
          {
            onSuccess: () => {
              if (activeSubtaskId === subtaskId) {
                setActiveSubtaskId(null)
                setIsSubtaskEditing(false)
              }
            }
          }
        )
      }
    })
  }

  if (!isDrawerOpen || !task) return null

  const activeProjectId = isEditing ? projectId : (task.project_id ?? null)
  const currentProject = projects.find((p) => p.id === activeProjectId)
  const displayStatus = isEditing ? status : task.status
  const displayPriority = isEditing ? priority : task.priority
  const priorityMeta = getPriorityBadgeMeta(displayPriority)

  const getStatusBadge = (st: TaskStatus) => {
    switch (st) {
      case 'done':
        return 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
      case 'in_progress':
        return 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20'
      case 'review':
        return 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20'
      case 'todo':
        return 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
      case 'backlog':
      default:
        return 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20'
    }
  }

  const handleReorderSubtask = (fromIndex: number, toIndex: number) => {
    if (!task?.subtasks || fromIndex === toIndex) return
    if (toIndex < 0 || toIndex >= task.subtasks.length) return
    const next = [...task.subtasks]
    const [moved] = next.splice(fromIndex, 1)
    next.splice(toIndex, 0, moved)
    reorderSubtasksMutation.mutate({
      taskId: task.id,
      subtaskIds: next.map((st) => st.id)
    })
  }

  const handleSubtaskDrop = (targetId: number, position: 'above' | 'below') => {
    if (!task?.subtasks || draggedSubtaskId === null || draggedSubtaskId === targetId) {
      setDraggedSubtaskId(null)
      setDragOverSubtask(null)
      return
    }
    const list = [...task.subtasks]
    const fromIdx = list.findIndex((s) => s.id === draggedSubtaskId)
    const targetIdx = list.findIndex((s) => s.id === targetId)
    if (fromIdx === -1 || targetIdx === -1) {
      setDraggedSubtaskId(null)
      setDragOverSubtask(null)
      return
    }
    const [moved] = list.splice(fromIdx, 1)
    const newTargetIdx = list.findIndex((s) => s.id === targetId)
    const insertIdx = position === 'below' ? newTargetIdx + 1 : newTargetIdx
    list.splice(insertIdx, 0, moved)

    setDraggedSubtaskId(null)
    setDragOverSubtask(null)

    reorderSubtasksMutation.mutate({
      taskId: task.id,
      subtaskIds: list.map((st) => st.id)
    })
  }

  const subtasksList = task.subtasks || []
  const hasActiveSubtask =
    activeSubtaskId !== null && subtasksList.some((st) => st.id === activeSubtaskId)
  const openCommentsBySubtask = taskComments.reduce<Record<number, number>>((acc, c) => {
    if (!c.is_resolved && c.subtask_id) {
      acc[c.subtask_id] = (acc[c.subtask_id] || 0) + 1
    }
    return acc
  }, {})
  const totalOpenComments = commentsFetched
    ? taskComments.filter((c) => !c.is_resolved).length
    : task.open_comments_count || 0

  const formatTimestamp = (iso?: string | null) => {
    if (!iso) return '—'
    return new Date(iso).toLocaleDateString(locale === 'id' ? 'id-ID' : 'en-US', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const dueDateInfo = task.due_date ? getSmartDueDate(task.due_date, locale, t) : null

  return (
    <>
      <div
        onClick={handleClose}
        className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 md:p-6 bg-slate-950/60 dark:bg-slate-950/80 backdrop-blur-sm animate-fade-in overflow-y-auto"
      >
        {/* Modal Dialog Window */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-5xl max-h-[92vh] sm:max-h-[88vh] bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col text-slate-900 dark:text-slate-100 animate-scale-in overflow-hidden z-10"
        >
          {hasActiveSubtask && activeSubtaskId !== null ? (
            <SubtaskDetailPanel
              taskId={task.id}
              taskTitle={task.title}
              subtasks={subtasksList}
              activeSubtaskId={activeSubtaskId}
              isRecurring={task.is_recurring ?? false}
              isEditing={isSubtaskEditing}
              onEditingChange={setIsSubtaskEditing}
              onBack={() => {
                setIsSubtaskEditing(false)
                setActiveSubtaskId(null)
              }}
              onSelectSubtask={(id) => {
                setIsSubtaskEditing(false)
                setActiveSubtaskId(id)
              }}
              onToggleComplete={(st, checked) =>
                toggleSubtaskMutation.mutate({
                  taskId: task.id,
                  subtaskId: st.id,
                  isCompleted: checked
                })
              }
              onToggleCancel={(st, cancelled) =>
                updateSubtaskMutation.mutateAsync({
                  taskId: task.id,
                  subtaskId: st.id,
                  isCancelled: cancelled
                })
              }
              onDelete={handleDeleteSubtask}
              onUpdate={(params) => updateSubtaskMutation.mutateAsync(params)}
              openCommentsCount={openCommentsBySubtask[activeSubtaskId] || 0}
              onOpenComments={() => openQuickCommentModal(activeSubtaskId)}
            />
          ) : (
          <>
            {/* Modal Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/60 shrink-0">
              {/* Left Badges */}
              <div className="flex items-center gap-2.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => toggleFocusMutation.mutate(task.id)}
                  className={`p-1.5 rounded-lg border transition-all cursor-pointer ${
                    task.is_focus
                      ? 'border-amber-500/40 bg-amber-500/10 text-amber-500 shadow-xs'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-400 hover:text-amber-500'
                  }`}
                  data-pr-tooltip={
                    task.is_focus
                      ? t('taskDrawer.unpinFocusTooltip')
                      : t('taskDrawer.pinFocusTooltip')
                  }
                >
                  <i className={`pi ${task.is_focus ? 'pi-star-fill' : 'pi-star'} text-xs`} />
                </button>

                <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded-md bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                  {t('taskDrawer.taskIdBadge', { id: task.id })}
                </span>

                {/* Current Project Pill */}
                {currentProject && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200/60 dark:border-indigo-800/60 text-indigo-700 dark:text-indigo-300">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: currentProject.color || '#6366f1' }}
                    />
                    <span className="truncate max-w-[150px]">{currentProject.name}</span>
                  </span>
                )}

                {/* Status Pill */}
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border ${getStatusBadge(
                    displayStatus
                  )}`}
                >
                  {t(`tasks.status.${displayStatus}`)}
                </span>

                {/* Recurring Pill */}
                {(task.recurring_task_id || task.is_recurring) && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-300 border border-purple-200 dark:border-purple-800/60">
                    <i className="pi pi-sync text-[9px]" />
                    <span>{t('tasks.recurringBadge')}</span>
                  </span>
                )}

                {/* Edit Mode Indicator */}
                {isEditing && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                    <i className="pi pi-pencil text-[9px]" />
                    <span>{t('taskDrawer.editModeBadge')}</span>
                  </span>
                )}
              </div>

              {/* Center Tabs Switcher (Hidden in Edit Mode for clean focus) */}
              {!isEditing && (
                <div className="flex items-center rounded-lg bg-slate-200/70 dark:bg-slate-800/80 p-0.5 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setActiveTab('details')}
                    className={`px-3 py-1 rounded-md transition-all flex items-center gap-1.5 cursor-pointer ${
                      activeTab === 'details'
                        ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs font-bold'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    <i className="pi pi-align-left text-[11px]" />
                    <span>{t('taskDrawer.tabDetails')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('comments')}
                    className={`px-3 py-1 rounded-md transition-all flex items-center gap-1.5 cursor-pointer ${
                      activeTab === 'comments'
                        ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs font-bold'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    <i className="pi pi-comments text-[11px]" />
                    <span>{t('taskDrawer.tabComments')}</span>
                    {totalOpenComments > 0 && (
                      <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-300">
                        {totalOpenComments}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('activities')}
                    className={`px-3 py-1 rounded-md transition-all flex items-center gap-1.5 cursor-pointer ${
                      activeTab === 'activities'
                        ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs font-bold'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    <i className="pi pi-history text-[11px]" />
                    <span>{t('taskDrawer.tabActivities')}</span>
                  </button>
                </div>
              )}

              {/* Right Action Icons */}
              <div className="flex items-center gap-1.5">
                {!isEditing ? (
                  <button
                    type="button"
                    onClick={handleEnterEdit}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-indigo-600 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800/80 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <i className="pi pi-pencil text-[11px]" />
                    <span>{t('taskDrawer.editTask')}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
                  >
                    <i className="pi pi-times text-[10px]" />
                    <span>{t('taskDrawer.cancelEdit')}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={deleteTaskMutation.isPending}
                  className="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/50 text-slate-400 hover:text-rose-500 dark:hover:text-rose-400 cursor-pointer transition-colors"
                  data-pr-tooltip={t('taskDrawer.deleteTaskTooltip')}
                  title={t('taskDrawer.deleteTaskTooltip')}
                >
                  <i className="pi pi-trash text-sm" />
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  className="p-1.5 rounded-lg hover:bg-slate-200/60 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer transition-colors"
                  data-pr-tooltip={t('taskDrawer.closeModalTooltip') || t('taskDrawer.closeDrawerTooltip')}
                  title={t('taskDrawer.closeModalTooltip') || t('taskDrawer.closeDrawerTooltip')}
                >
                  <i className="pi pi-times text-sm" />
                </button>
              </div>
            </div>

            {/* Modal Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
              {errorMsg && (
                <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/20 bg-rose-500/10 p-3.5 text-xs text-rose-600 dark:text-rose-400">
                  <i className="pi pi-exclamation-circle text-base mt-0.5 shrink-0" />
                  <span className="flex-1 font-medium leading-relaxed">{errorMsg}</span>
                  <button
                    type="button"
                    onClick={() => setErrorMsg(null)}
                    className="text-rose-500/70 hover:text-rose-500 cursor-pointer"
                  >
                    <i className="pi pi-times text-xs" />
                  </button>
                </div>
              )}

              {/* Recurring Task Instance Info Banner */}
              {(task.recurring_task_id || task.is_recurring) && task.due_date && (
                <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl border border-purple-200 dark:border-purple-800/60 bg-purple-50/80 dark:bg-purple-950/40 text-xs text-purple-900 dark:text-purple-200 animate-fade-in shadow-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-6 h-6 rounded-lg bg-purple-600/10 dark:bg-purple-500/20 text-purple-600 dark:text-purple-300 flex items-center justify-center shrink-0">
                      <i className="pi pi-sync text-xs" />
                    </div>
                    <div className="min-w-0">
                      <span className="font-semibold block truncate">
                        {t('taskDrawer.recurringInstanceBanner', {
                          pattern: task.recurrence_pattern
                            ? t(`taskDrawer.patterns.${task.recurrence_pattern}`)
                            : t('tasks.recurringBadge'),
                          date: new Date(task.due_date).toLocaleDateString(
                            locale === 'id' ? 'id-ID' : 'en-US',
                            {
                              weekday: 'long',
                              day: 'numeric',
                              month: 'long',
                              year: 'numeric'
                            }
                          )
                        })}
                      </span>
                    </div>
                  </div>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-white/80 dark:bg-slate-900/80 border border-purple-200 dark:border-purple-800/80 font-medium shrink-0">
                    {getSmartDueDate(task.due_date, locale, t).text}
                  </span>
                </div>
              )}

              {!isEditing && activeTab === 'comments' ? (
                <div className="p-1">
                  <TaskCommentsPanel
                    taskId={task.id}
                    subtasks={subtasksList}
                    initialSubtaskId={commentSubtaskId}
                    onClearInitialSubtask={() => setCommentSubtaskId(null)}
                    onSelectSubtask={(subtaskId) => {
                      setIsSubtaskEditing(false)
                      setActiveSubtaskId(subtaskId)
                      setActiveTab('details')
                    }}
                  />
                </div>
              ) : !isEditing && activeTab === 'activities' ? (
                <div className="p-2">
                  <TaskActivityTimeline taskId={task.id} />
                </div>
              ) : !isEditing ? (
                /* ===================== VIEW MODE (CLEAN READ-ONLY FOCUS) ===================== */
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Left Column (Span 8): Title, Tags, Read-Only Description, Checklist, Progress Note */}
                  <div className="lg:col-span-8 space-y-6">
                    {/* Read-only Title & Tags */}
                    <div className="space-y-2.5">
                      <h2
                        className={`text-xl sm:text-2xl font-bold leading-snug break-words ${
                          task.status === 'done'
                            ? 'line-through text-slate-400 dark:text-slate-500'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {task.title}
                      </h2>

                      {Array.isArray(task.tags) && task.tags.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {task.tags.map((tag) => (
                            <span
                              key={tag}
                              className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800/60"
                            >
                              #{tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Pure Read-Only Description (No click-to-edit / No editor toolbar) */}
                    <div className="space-y-1.5">
                      <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        {t('taskModal.descriptionLabel')}
                      </span>
                      <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-4">
                        {task.description && task.description.trim() ? (
                          <FlexMarkdownView content={task.description} />
                        ) : (
                          <p className="text-xs text-slate-400 dark:text-slate-500 italic">
                            {t('taskDrawer.noDescription')}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Checklist Subtasks */}
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-4 shadow-xs">
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <span className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                          <i className="pi pi-check-square text-indigo-500 dark:text-indigo-400" />
                          <span>
                            {t('taskDrawer.subtasksChecklist', {
                              completed: task.subtasks_completed,
                              total: task.subtasks_count
                            })}
                            {Boolean(task.subtasks_cancelled && task.subtasks_cancelled > 0) && (
                              <span className="ml-1.5 text-xs text-amber-600 dark:text-amber-400 font-normal">
                                • {task.subtasks_cancelled} {t('taskDrawer.subtaskSkipped').toLowerCase()}
                              </span>
                            )}
                          </span>
                        </span>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setIsAddSubtaskOpen((prev) => !prev)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                              isAddSubtaskOpen
                                ? 'bg-indigo-50 dark:bg-indigo-950/70 border-indigo-300 dark:border-indigo-700 text-indigo-600 dark:text-indigo-300'
                                : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-indigo-300 hover:text-indigo-600'
                            }`}
                          >
                            <i className={`pi ${isAddSubtaskOpen ? 'pi-minus' : 'pi-plus'} text-[9px]`} />
                            <span>{t('taskDrawer.addSubtaskBtn')}</span>
                          </button>

                          <span className="text-xs font-mono font-bold text-indigo-600 dark:text-indigo-400 px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200/50 dark:border-indigo-800/50">
                            {task.progress_percent}%
                          </span>
                        </div>
                      </div>

                      {/* Progress Bar */}
                      <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden mb-3.5">
                        <div
                          className="h-full bg-gradient-to-r from-indigo-500 to-indigo-600 transition-all duration-300"
                          style={{ width: `${task.progress_percent}%` }}
                        />
                      </div>

                      {/* Subtask Items List */}
                      <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                        {subtasksList.map((st, idx) => (
                          <SubtaskItemRow
                            key={st.id}
                            subtask={st}
                            index={idx}
                            total={subtasksList.length}
                            isDragging={draggedSubtaskId === st.id}
                            dropPosition={
                              dragOverSubtask?.id === st.id ? dragOverSubtask.position : null
                            }
                            onDragStart={() => setDraggedSubtaskId(st.id)}
                            onDragOver={(e) => {
                              e.preventDefault()
                              if (draggedSubtaskId === null || draggedSubtaskId === st.id) return
                              const rect = e.currentTarget.getBoundingClientRect()
                              const pos = e.clientY - rect.top > rect.height / 2 ? 'below' : 'above'
                              if (dragOverSubtask?.id !== st.id || dragOverSubtask.position !== pos) {
                                setDragOverSubtask({ id: st.id, position: pos })
                              }
                            }}
                            onDrop={(e) => {
                              e.preventDefault()
                              const pos =
                                dragOverSubtask?.id === st.id ? dragOverSubtask.position : 'below'
                              handleSubtaskDrop(st.id, pos)
                            }}
                            onDragEnd={() => {
                              setDraggedSubtaskId(null)
                              setDragOverSubtask(null)
                            }}
                            onMoveUp={() => handleReorderSubtask(idx, idx - 1)}
                            onMoveDown={() => handleReorderSubtask(idx, idx + 1)}
                            onOpenDetail={() => {
                              setIsSubtaskEditing(false)
                              setActiveSubtaskId(st.id)
                            }}
                            onOpenComments={() => openQuickCommentModal(st.id)}
                            openCommentsCount={openCommentsBySubtask[st.id] || 0}
                            onToggle={(checked) =>
                              toggleSubtaskMutation.mutate({
                                taskId: task.id,
                                subtaskId: st.id,
                                isCompleted: checked
                              })
                            }
                            onToggleCancel={(cancelled) =>
                              updateSubtaskMutation.mutateAsync({
                                taskId: task.id,
                                subtaskId: st.id,
                                isCancelled: cancelled
                              })
                            }
                            onDelete={handleDeleteSubtask}
                          />
                        ))}
                        {(!task.subtasks || task.subtasks.length === 0) && (
                          <p className="text-xs text-slate-400 dark:text-slate-500 text-center py-3 italic">
                            {t('taskDrawer.addSubtaskPlaceholder')}
                          </p>
                        )}
                      </div>

                      {/* Collapsible Add Subtask Form */}
                      {isAddSubtaskOpen && (
                        <form
                          onSubmit={handleAddSubtaskSubmit}
                          className="space-y-2.5 pt-3 mt-3 border-t border-slate-100 dark:border-slate-800/70 animate-fade-in"
                        >
                          <div className="flex gap-2">
                            <InputText
                              autoFocus
                              value={newSubtaskTitle}
                              onChange={(e) => setNewSubtaskTitle(e.target.value)}
                              placeholder={t('taskDrawer.addSubtaskPlaceholder')}
                            />
                            <button
                              type="button"
                              onClick={() => setIsAddingWithDetails(!isAddingWithDetails)}
                              data-pr-tooltip={t('taskDrawer.subtaskDetails')}
                              className={`px-3 py-2 rounded-xl border text-xs transition-colors cursor-pointer shrink-0 ${
                                isAddingWithDetails
                                  ? 'bg-indigo-50 dark:bg-indigo-950/70 border-indigo-400 dark:border-indigo-700 text-indigo-600 dark:text-indigo-400 font-medium'
                                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                              }`}
                              title={t('taskDrawer.subtaskDetails')}
                            >
                              <i className="pi pi-sliders-h text-xs" />
                            </button>
                            <button
                              type="submit"
                              disabled={addSubtaskMutation.isPending || !newSubtaskTitle.trim()}
                              data-pr-tooltip={t('taskDrawer.addSubtaskTooltip')}
                              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50 text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer shrink-0"
                            >
                              {addSubtaskMutation.isPending && (
                                <i className="pi pi-spin pi-spinner text-xs" />
                              )}
                              {t('taskDrawer.add')}
                            </button>
                          </div>

                          <div className="flex items-center justify-between px-0.5">
                            <label
                              htmlFor={newSubtaskSkippableId}
                              className="flex items-center gap-2 cursor-pointer select-none"
                            >
                              <Checkbox
                                inputId={newSubtaskSkippableId}
                                checked={newSubtaskSkippable}
                                onChange={(e) => setNewSubtaskSkippable(Boolean(e.checked))}
                              />
                              <span className="text-[11px] text-slate-600 dark:text-slate-400">
                                {t('recurring.form.subtaskSkippableLabel')}
                              </span>
                            </label>
                            {!newSubtaskSkippable && (
                              <span className="text-[10px] text-rose-500 dark:text-rose-400 font-medium">
                                {t('recurring.form.subtaskMandatoryNote')}
                              </span>
                            )}
                          </div>

                          {isAddingWithDetails && (
                            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/40 space-y-2.5 animate-fade-in text-xs">
                              <div>
                                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                                  {t('taskDrawer.subtaskDetails')}
                                </label>
                                <InputTextarea
                                  rows={2}
                                  autoResize
                                  value={newSubtaskDescription}
                                  onChange={(e) => setNewSubtaskDescription(e.target.value)}
                                  placeholder={t('taskDrawer.subtaskDescriptionPlaceholder')}
                                />
                              </div>
                              {!task.is_recurring && (
                                <div>
                                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                                    {t('taskDrawer.subtaskDueDate')}
                                  </label>
                                  <Calendar
                                    value={newSubtaskDueDate}
                                    onChange={(e) => setNewSubtaskDueDate(e.value as Date | null)}
                                    showTime
                                    hourFormat="24"
                                    placeholder={t('taskDrawer.subtaskDueDatePlaceholder')}
                                    className="w-full text-xs"
                                    showIcon
                                    showButtonBar
                                    appendTo={document.body}
                                  />
                                </div>
                              )}
                            </div>
                          )}
                        </form>
                      )}
                    </div>

                    {/* Progress Logging Card (Read-Only + Collapsible Input) */}
                    <div className="rounded-xl border border-indigo-200/80 dark:border-indigo-500/30 bg-indigo-50/60 dark:bg-indigo-950/20 p-4">
                      <div className="flex items-center justify-between gap-2 mb-2.5">
                        <span className="text-xs sm:text-sm font-semibold text-indigo-950 dark:text-indigo-200 flex items-center gap-2">
                          <i className="pi pi-history text-indigo-600 dark:text-indigo-400" />
                          {t('taskDrawer.lastProgressNote')}
                        </span>

                        <div className="flex items-center gap-2">
                          {task.last_progress_at && (
                            <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                              {new Date(task.last_progress_at).toLocaleTimeString(
                                locale === 'id' ? 'id-ID' : 'en-US',
                                {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                  day: 'numeric',
                                  month: 'short'
                                }
                              )}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => setIsLogProgressOpen((prev) => !prev)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                              isLogProgressOpen
                                ? 'bg-indigo-600 text-white border-indigo-600'
                                : 'bg-white dark:bg-slate-900 border-indigo-200 dark:border-indigo-800 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/60'
                            }`}
                          >
                            <i className={`pi ${isLogProgressOpen ? 'pi-minus' : 'pi-plus'} text-[9px]`} />
                            <span>{t('taskDrawer.addProgressLog')}</span>
                          </button>
                        </div>
                      </div>

                      {task.last_progress_note ? (
                        <div className="p-3 rounded-xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-slate-200 shadow-xs">
                          <p className="font-semibold text-indigo-600 dark:text-indigo-400 text-[11px] mb-1">
                            {t('taskDrawer.lastWorkedOn')}
                          </p>
                          <FlexMarkdownView content={task.last_progress_note} compact />
                        </div>
                      ) : (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {t('taskDrawer.noLogYet')}
                        </p>
                      )}

                      {isLogProgressOpen && (
                        <form
                          onSubmit={handleLogProgressSubmit}
                          className="flex gap-2 mt-3 pt-3 border-t border-indigo-200/60 dark:border-indigo-800/40 animate-fade-in"
                        >
                          <InputText
                            autoFocus
                            value={newProgressNote}
                            onChange={(e) => setNewProgressNote(e.target.value)}
                            placeholder={t('taskDrawer.progressPlaceholder')}
                          />
                          <button
                            type="submit"
                            disabled={logProgressMutation.isPending || !newProgressNote.trim()}
                            data-pr-tooltip={t('taskDrawer.saveProgressTooltip')}
                            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-xs font-semibold text-white flex items-center gap-1.5 transition-colors shadow-xs cursor-pointer shrink-0"
                          >
                            {logProgressMutation.isPending && (
                              <i className="pi pi-spin pi-spinner text-xs" />
                            )}
                            {t('taskDrawer.saveProgressNote')}
                          </button>
                        </form>
                      )}
                    </div>
                  </div>

                  {/* Right Column (Span 4): Read-Only Attributes Summary + Reminders */}
                  <div className="lg:col-span-4 space-y-5">
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/50 p-4 space-y-3.5 shadow-xs">
                      <div className="flex items-center justify-between">
                        <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          {t('taskDrawer.taskAttributesTitle')}
                        </h4>
                        <button
                          type="button"
                          onClick={handleEnterEdit}
                          className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer flex items-center gap-1"
                        >
                          <i className="pi pi-pencil text-[9px]" />
                          {t('taskDrawer.editTask')}
                        </button>
                      </div>

                      <dl className="space-y-3 text-xs">
                        {/* Status */}
                        <div className="flex items-center justify-between gap-2">
                          <dt className="text-slate-500 dark:text-slate-400">
                            {t('taskDrawer.status')}
                          </dt>
                          <dd>
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold border ${getStatusBadge(
                                task.status
                              )}`}
                            >
                              {t(`tasks.status.${task.status}`)}
                            </span>
                          </dd>
                        </div>

                        {/* Priority */}
                        <div className="flex items-center justify-between gap-2">
                          <dt className="text-slate-500 dark:text-slate-400">
                            {t('taskDrawer.priority')}
                          </dt>
                          <dd className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
                            <i className={`pi ${priorityMeta.icon} text-xs ${priorityMeta.colorClass}`} />
                            <span>{t(`tasks.priority.${task.priority}`)}</span>
                          </dd>
                        </div>

                        {/* Project */}
                        <div className="flex items-center justify-between gap-2">
                          <dt className="text-slate-500 dark:text-slate-400">
                            {t('taskDrawer.projectLabel')}
                          </dt>
                          <dd className="min-w-0 text-right">
                            {currentProject ? (
                              <span className="inline-flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-200">
                                <span
                                  className="w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: currentProject.color || '#6366f1' }}
                                />
                                <span className="truncate max-w-[160px]">{currentProject.name}</span>
                              </span>
                            ) : (
                              <span className="text-slate-400 dark:text-slate-500">
                                {t('taskDrawer.noProjectOption')}
                              </span>
                            )}
                          </dd>
                        </div>

                        {/* Due Date */}
                        {!task.is_recurring && (
                          <div className="flex items-start justify-between gap-2">
                            <dt className="text-slate-500 dark:text-slate-400">
                              {t('taskDrawer.dueDate')}
                            </dt>
                            <dd className="text-right">
                              {task.due_date ? (
                                <div className="space-y-1">
                                  <span className="block font-medium text-slate-800 dark:text-slate-200">
                                    {formatTimestamp(task.due_date)}
                                  </span>
                                  {dueDateInfo && (
                                    <span
                                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold ${
                                        dueDateInfo.isOverdue
                                          ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400'
                                          : 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-300'
                                      }`}
                                    >
                                      {dueDateInfo.text}
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <span className="text-slate-400 dark:text-slate-500">
                                  {t('taskDrawer.noDueDate')}
                                </span>
                              )}
                            </dd>
                          </div>
                        )}

                        {/* Recurrence */}
                        {(task.is_recurring || task.recurring_task_id) && (
                          <div className="flex items-center justify-between gap-2">
                            <dt className="text-slate-500 dark:text-slate-400">
                              {t('taskDrawer.repeatTaskLabel')}
                            </dt>
                            <dd className="font-medium text-purple-600 dark:text-purple-300">
                              {task.recurrence_pattern
                                ? t(`taskDrawer.patterns.${task.recurrence_pattern}`)
                                : t('tasks.recurringBadge')}
                              {(task.recurrence_interval || 1) > 1
                                ? ` (x${task.recurrence_interval})`
                                : ''}
                            </dd>
                          </div>
                        )}

                        {/* Timestamps */}
                        <div className="pt-2.5 border-t border-slate-200/80 dark:border-slate-800 space-y-1.5 text-[11px]">
                          <div className="flex items-center justify-between gap-2 text-slate-500 dark:text-slate-400">
                            <span>{t('taskDrawer.createdAt')}</span>
                            <span className="font-mono">{formatTimestamp(task.created_at)}</span>
                          </div>
                          <div className="flex items-center justify-between gap-2 text-slate-500 dark:text-slate-400">
                            <span>{t('taskDrawer.updatedAt')}</span>
                            <span className="font-mono">{formatTimestamp(task.updated_at)}</span>
                          </div>
                        </div>
                      </dl>
                    </div>

                    {/* Task Reminders Section */}
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/50 p-4 shadow-xs">
                      <TaskReminderSection
                        taskId={task.id}
                        taskTitle={task.title}
                        dueDate={task.due_date}
                      />
                    </div>
                  </div>
                </div>
              ) : (
                /* ===================== EDIT MODE (FULL PRIMEREACT FORM) ===================== */
                <form id="task-detail-edit-form" onSubmit={handleSubmitMain}>
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    {/* Left Column (Span 7): Title, Description, Tags */}
                    <div className="lg:col-span-7 space-y-5">
                      <div>
                        <label
                          htmlFor={titleInputId}
                          className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5"
                        >
                          {t('taskDrawer.titleLabel')}{' '}
                          <span className="text-rose-500 font-bold">*</span>
                        </label>
                        <InputText
                          id={titleInputId}
                          autoFocus
                          value={title}
                          invalid={Boolean(titleError)}
                          onChange={(e) => {
                            setTitle(e.target.value)
                            if (e.target.value.trim()) setTitleError(null)
                          }}
                          onBlur={handleTitleBlur}
                          placeholder={`${t('taskDrawer.titleLabel')}...`}
                          className="text-base! sm:text-lg! font-bold!"
                        />
                        {titleError && (
                          <p className="text-[11px] text-rose-500 mt-1 flex items-center gap-1">
                            <i className="pi pi-exclamation-circle text-[10px]" /> {titleError}
                          </p>
                        )}
                      </div>

                      <FlexMarkdownEditor
                        value={description}
                        onChange={setDescription}
                        label={t('taskDrawer.descriptionPlaceholder')}
                        placeholder={t('taskDrawer.descriptionPlaceholder')}
                        defaultMode="edit"
                        resetKey={`edit-${task.id}`}
                        minRows={6}
                      />

                      <div>
                        <label
                          htmlFor={tagsInputId}
                          className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5"
                        >
                          {t('taskDrawer.tagsLabel')}
                        </label>
                        <Chips
                          inputId={tagsInputId}
                          value={tags}
                          onChange={(e) =>
                            setTags(
                              (e.value || []).map((v) => v.trim().toLowerCase()).filter(Boolean)
                            )
                          }
                          separator=","
                          addOnBlur
                          allowDuplicate={false}
                          placeholder={t('taskDrawer.tagsPlaceholder')}
                          className="w-full"
                        />
                      </div>
                    </div>

                    {/* Right Column (Span 5): PrimeReact Attributes & Recurrence */}
                    <div className="lg:col-span-5 space-y-5">
                      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/50 p-4 space-y-3.5 shadow-xs">
                        <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          {t('taskDrawer.taskAttributesTitle')}
                        </h4>

                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label
                              htmlFor={statusSelectId}
                              className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
                            >
                              {t('taskDrawer.status')}
                            </label>
                            <Dropdown
                              inputId={statusSelectId}
                              value={status}
                              options={statusOptions}
                              onChange={(e) => handleStatusChange(e.value as TaskStatus)}
                              itemTemplate={statusOptionTemplate}
                              valueTemplate={(opt) => statusOptionTemplate(opt)}
                              appendTo={document.body}
                            />
                          </div>

                          <div>
                            <label
                              htmlFor={prioritySelectId}
                              className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
                            >
                              {t('taskDrawer.priority')}
                            </label>
                            <Dropdown
                              inputId={prioritySelectId}
                              value={priority}
                              options={priorityOptions}
                              onChange={(e) => {
                                setPriority(e.value as TaskPriority)
                                setErrorMsg(null)
                              }}
                              itemTemplate={priorityOptionTemplate}
                              valueTemplate={(opt) => priorityOptionTemplate(opt)}
                              appendTo={document.body}
                            />
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor={projectSelectId}
                            className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
                          >
                            {t('taskDrawer.projectLabel')}
                          </label>
                          <Dropdown
                            inputId={projectSelectId}
                            value={projectId}
                            options={projectOptions}
                            onChange={(e) => {
                              setProjectId((e.value as number | null) ?? null)
                              setErrorMsg(null)
                            }}
                            filter={projects.length > 5}
                            showClear={projectId !== null}
                            placeholder={t('taskDrawer.noProjectOption')}
                            itemTemplate={(opt) =>
                              projectOptionTemplate(opt, t('taskDrawer.noProjectOption'))
                            }
                            valueTemplate={(opt) =>
                              projectOptionTemplate(opt, t('taskDrawer.noProjectOption'))
                            }
                            appendTo={document.body}
                          />
                        </div>

                        {!isRecurring && (
                          <div>
                            <div className="flex items-center justify-between mb-1">
                              <label
                                htmlFor={dueDateId}
                                className="block text-[11px] font-medium text-slate-600 dark:text-slate-400"
                              >
                                {t('taskDrawer.dueDate')}
                              </label>
                              {dueDate && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDueDate(null)
                                    setErrorMsg(null)
                                  }}
                                  className="text-[10px] text-slate-400 hover:text-rose-500 flex items-center gap-1 transition-colors cursor-pointer"
                                  title={t('common.clear')}
                                >
                                  <i className="pi pi-times text-[9px]" />
                                  <span>{t('common.clear')}</span>
                                </button>
                              )}
                            </div>
                            <Calendar
                              inputId={dueDateId}
                              value={dueDate}
                              onChange={(e) => {
                                setDueDate((e.value as Date) || null)
                                setErrorMsg(null)
                              }}
                              showTime
                              hourFormat="24"
                              showIcon
                              dateFormat="dd/mm/yy"
                              locale={locale}
                              placeholder={t('taskDrawer.dueDate')}
                              className="w-full text-xs"
                              touchUI={false}
                              showButtonBar
                              appendTo={document.body}
                            />
                          </div>
                        )}
                      </div>

                      {/* Repeat Task Section */}
                      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/50 p-4 transition-all shadow-xs">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div
                              className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors ${
                                isRecurring
                                  ? 'bg-indigo-600 text-white shadow-xs'
                                  : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              <i className="pi pi-sync text-xs" />
                            </div>
                            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                              {t('taskDrawer.repeatTaskLabel')}
                            </span>
                          </div>

                          <InputSwitch
                            checked={isRecurring}
                            onChange={(e) => setIsRecurring(Boolean(e.value))}
                            aria-label={t('taskDrawer.repeatTaskLabel')}
                          />
                        </div>

                        {isRecurring && (
                          <div className="mt-3.5 pt-3 border-t border-slate-200/80 dark:border-slate-800/80 space-y-3 animate-fade-in">
                            <div>
                              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                                {t('taskDrawer.repeatPatternLabel')}
                              </label>
                              <SelectButton
                                value={recurrencePattern}
                                options={patternOptions}
                                allowEmpty={false}
                                onChange={(e) => {
                                  if (e.value) setRecurrencePattern(e.value as RecurrencePattern)
                                }}
                              />
                            </div>

                            <div className="grid grid-cols-2 gap-2.5">
                              <div>
                                <label
                                  htmlFor={intervalId}
                                  className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
                                >
                                  {t('taskDrawer.repeatIntervalLabel')}
                                </label>
                                <InputNumber
                                  inputId={intervalId}
                                  min={1}
                                  max={365}
                                  value={recurrenceInterval}
                                  onValueChange={(e) =>
                                    setRecurrenceInterval(Math.max(1, Number(e.value) || 1))
                                  }
                                  showButtons
                                  buttonLayout="horizontal"
                                  decrementButtonIcon="pi pi-minus text-[10px]"
                                  incrementButtonIcon="pi pi-plus text-[10px]"
                                />
                              </div>

                              <div>
                                <div className="flex items-center justify-between mb-1">
                                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                                    {t('taskDrawer.repeatEndDateLabel')}
                                  </label>
                                  {recurrenceEndDate && (
                                    <button
                                      type="button"
                                      onClick={() => setRecurrenceEndDate(null)}
                                      className="text-[10px] text-slate-400 hover:text-rose-500 flex items-center gap-1 transition-colors cursor-pointer"
                                      title={t('common.clear')}
                                    >
                                      <i className="pi pi-times text-[9px]" />
                                      <span>{t('common.clear')}</span>
                                    </button>
                                  )}
                                </div>
                                <Calendar
                                  value={recurrenceEndDate}
                                  onChange={(e) =>
                                    setRecurrenceEndDate((e.value as Date) || null)
                                  }
                                  showIcon
                                  showButtonBar
                                  dateFormat="dd/mm/yy"
                                  locale={locale}
                                  placeholder="DD/MM/YYYY"
                                  className="w-full text-xs"
                                  appendTo={document.body}
                                />
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </form>
              )}
            </div>

            {/* Modal Sticky Footer */}
            <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/95 dark:bg-slate-950/90 backdrop-blur-sm flex items-center justify-between gap-3 shrink-0">
              {!isEditing ? (
                /* View Mode Footer: Clean & Minimal */
                <>
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 min-w-0">
                    <span className="font-mono">{t('taskDrawer.taskIdBadge', { id: task.id })}</span>
                    <span>•</span>
                    <span className="truncate">
                      {t('taskDrawer.updatedAt')}: {formatTimestamp(task.updated_at)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {activeTab !== 'comments' && (
                      <button
                        type="button"
                        onClick={() => openQuickCommentModal(null)}
                        className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-indigo-400 hover:text-indigo-600 dark:hover:text-indigo-400 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <i className="pi pi-comment text-[11px]" />
                        <span>{t('taskDrawer.quickCommentBtn')}</span>
                        {totalOpenComments > 0 && (
                          <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-300">
                            {totalOpenComments}
                          </span>
                        )}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleClose}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-400 transition-colors cursor-pointer"
                    >
                      {t('taskDrawer.closeBtn')}
                    </button>
                    <button
                      type="button"
                      onClick={handleEnterEdit}
                      className="px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white shadow-sm flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <i className="pi pi-pencil text-[10px]" />
                      {t('taskDrawer.editTask')}
                    </button>
                  </div>
                </>
              ) : (
                /* Edit Mode Footer: Dirty tracking + Reset / Cancel / Save */
                <>
                  <div className="flex items-center gap-2 min-w-0">
                    {updateTaskMutation.isPending ? (
                      <span className="flex items-center gap-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400">
                        <i className="pi pi-spin pi-spinner text-xs" />
                        <span className="truncate">{t('taskDrawer.savingChanges')}</span>
                      </span>
                    ) : isDirty ? (
                      <span className="flex items-center gap-1.5 text-xs font-medium text-amber-600 dark:text-amber-400">
                        <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse shrink-0" />
                        <span className="truncate">{t('taskDrawer.unsavedChanges')}</span>
                      </span>
                    ) : (
                      <span className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 font-medium">
                        <i className="pi pi-check-circle text-xs text-emerald-500" />
                        <span className="truncate">
                          {t('taskDrawer.saved')} • {t('taskDrawer.taskIdBadge', { id: task.id })}
                        </span>
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isDirty && (
                      <button
                        type="button"
                        onClick={handleResetMain}
                        disabled={updateTaskMutation.isPending}
                        data-pr-tooltip={t('taskDrawer.resetTaskTooltip')}
                        className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
                      >
                        {t('taskDrawer.resetChanges')}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleCancelEdit}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-400 transition-colors cursor-pointer"
                    >
                      {t('common.cancel')}
                    </button>
                    <button
                      type="submit"
                      form="task-detail-edit-form"
                      disabled={updateTaskMutation.isPending || !isDirty || !title.trim()}
                      data-pr-tooltip={t('taskDrawer.saveTaskTooltip')}
                      className="min-w-[130px] justify-center px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-xs font-semibold text-white shadow-sm flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      {updateTaskMutation.isPending && (
                        <i className="pi pi-spin pi-spinner text-[10px]" />
                      )}
                      {updateTaskMutation.isPending
                        ? t('taskDrawer.savingChanges')
                        : t('taskDrawer.saveChanges')}
                    </button>
                  </div>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>

    <TaskCommentModal
      isOpen={isCommentModalOpen}
      taskId={task.id}
      taskTitle={task.title}
      subtasks={subtasksList}
      initialSubtaskId={commentModalSubtaskId}
      onClose={() => {
        setIsCommentModalOpen(false)
        setCommentModalSubtaskId(null)
      }}
      onOpenFullCommentsTab={(subtaskId) => {
        setCommentSubtaskId(subtaskId)
        setIsSubtaskEditing(false)
        setActiveSubtaskId(null)
        setActiveTab('comments')
      }}
    />
  </>
  )
}
