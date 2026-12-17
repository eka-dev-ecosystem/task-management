import { Calendar } from 'primereact/calendar'
import { Checkbox } from 'primereact/checkbox'
import { Chips } from 'primereact/chips'
import { Dropdown } from 'primereact/dropdown'
import { InputNumber } from 'primereact/inputnumber'
import { InputSwitch } from 'primereact/inputswitch'
import { InputText } from 'primereact/inputtext'
import { InputTextarea } from 'primereact/inputtextarea'
import { SelectButton } from 'primereact/selectbutton'
import React, { useEffect, useId, useMemo, useState } from 'react'

import { getLocalizedErrorMessage } from '@/api'
import { ProjectModal } from '@/features/projects'
import {
  getPriorityOptions,
  getProjectOptions,
  getStatusOptions,
  priorityOptionTemplate,
  projectOptionTemplate,
  statusOptionTemplate
} from '@/features/tasks/TaskFormOptionTemplates'
import { useCreateTask, useProjects } from '@/hooks'
import { useTranslation } from '@/i18n'
import { useUIStore } from '@/stores'
import type { RecurrencePattern, TaskPriority, TaskStatus } from '@/types'

interface LocalSubtask {
  id: string
  title: string
  is_skippable?: boolean
}

export const TaskModal: React.FC = () => {
  const { isCreateTaskModalOpen, closeCreateTaskModal, createTaskInitialProjectId } = useUIStore()
  const createTaskMutation = useCreateTask()
  const { data: projects = [] } = useProjects()
  const { t, locale } = useTranslation()

  const titleId = useId()
  const titleErrorId = useId()
  const descId = useId()
  const statusId = useId()
  const priorityId = useId()
  const projectIdInput = useId()
  const dueDateId = useId()
  const intervalId = useId()
  const tagsId = useId()
  const newSubtaskId = useId()
  const skippableId = useId()
  const focusId = useId()

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [status, setStatus] = useState<TaskStatus>('todo')
  const [priority, setPriority] = useState<TaskPriority>('medium')
  const [dueDate, setDueDate] = useState<Date | null>(null)
  const [projectId, setProjectId] = useState<number | null>(null)
  const [isCreateProjectOpen, setIsCreateProjectOpen] = useState(false)
  const [isFocus, setIsFocus] = useState(false)
  const [tags, setTags] = useState<string[]>([])
  const [subtasks, setSubtasks] = useState<LocalSubtask[]>([])
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('')
  const [newSubtaskSkippable, setNewSubtaskSkippable] = useState(true)
  const [isRecurring, setIsRecurring] = useState(false)
  const [recurrencePattern, setRecurrencePattern] = useState<RecurrencePattern>('daily')
  const [recurrenceInterval, setRecurrenceInterval] = useState<number>(1)
  const [recurrenceEndDate, setRecurrenceEndDate] = useState<Date | null>(null)
  const [touched, setTouched] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    if (isCreateTaskModalOpen) {
      setProjectId(createTaskInitialProjectId)
    }
  }, [isCreateTaskModalOpen, createTaskInitialProjectId])

  const statusOptions = useMemo(() => getStatusOptions(t, false), [t])
  const priorityOptions = useMemo(() => getPriorityOptions(t), [t])
  const projectOptions = useMemo(
    () => getProjectOptions(projects, t('taskModal.noProjectOption')),
    [projects, t]
  )
  const patternOptions = useMemo(
    () =>
      (['daily', 'weekdays', 'weekly', 'monthly'] as const).map((pat) => ({
        value: pat,
        label: t(`taskModal.patterns.${pat}`)
      })),
    [t]
  )

  if (!isCreateTaskModalOpen) return null

  const isTitleInvalid = touched && !title.trim()

  const handleClose = () => {
    setTitle('')
    setDescription('')
    setStatus('todo')
    setPriority('medium')
    setDueDate(null)
    setProjectId(null)
    setIsFocus(false)
    setTags([])
    setSubtasks([])
    setNewSubtaskTitle('')
    setNewSubtaskSkippable(true)
    setIsRecurring(false)
    setRecurrencePattern('daily')
    setRecurrenceInterval(1)
    setRecurrenceEndDate(null)
    setTouched(false)
    setErrorMsg(null)
    closeCreateTaskModal()
  }

  const handleAddSubtask = () => {
    if (!newSubtaskTitle.trim()) return
    setSubtasks((prev) => [
      ...prev,
      {
        id: `st_${Date.now()}_${prev.length}`,
        title: newSubtaskTitle.trim(),
        is_skippable: newSubtaskSkippable
      }
    ])
    setNewSubtaskTitle('')
    setNewSubtaskSkippable(true)
  }

  const handleToggleSubtaskSkippable = (id: string) => {
    setSubtasks((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, is_skippable: !(item.is_skippable ?? true) } : item
      )
    )
  }

  const handleRemoveSubtask = (idToRemove: string) => {
    setSubtasks((prev) => prev.filter((item) => item.id !== idToRemove))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setTouched(true)
    setErrorMsg(null)
    if (!title.trim()) return

    const normalizedTags = tags
      .map((tag) => tag.trim().toLowerCase())
      .filter((tag, idx, arr) => Boolean(tag) && arr.indexOf(tag) === idx)

    const finalSubtasks = subtasks.map((item) => ({
      title: item.title,
      is_skippable: item.is_skippable ?? true
    }))
    if (newSubtaskTitle.trim()) {
      finalSubtasks.push({
        title: newSubtaskTitle.trim(),
        is_skippable: newSubtaskSkippable
      })
    }

    try {
      await createTaskMutation.mutateAsync({
        title: title.trim(),
        description: description.trim(),
        status,
        priority,
        project_id: projectId,
        due_date: !isRecurring && dueDate ? dueDate.toISOString() : undefined,
        is_focus: isFocus,
        tags: normalizedTags,
        subtasks: finalSubtasks,
        is_recurring: isRecurring,
        recurrence_pattern: isRecurring ? recurrencePattern : undefined,
        recurrence_interval: isRecurring ? recurrenceInterval : undefined,
        recurrence_end_date:
          isRecurring && recurrenceEndDate ? recurrenceEndDate.toISOString() : undefined
      })

      handleClose()
    } catch (err) {
      setErrorMsg(getLocalizedErrorMessage(err, t))
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/45 dark:bg-slate-950/75 backdrop-blur-sm animate-fade-in overflow-y-auto">
      <div className="relative w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl text-slate-900 dark:text-slate-100">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800 mb-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <i className="pi pi-plus-circle text-indigo-500 dark:text-indigo-400" />
            {t('taskModal.createTitle')}
          </h2>
          <button
            type="button"
            onClick={handleClose}
            data-pr-tooltip={t('common.close')}
            className="p-1 rounded text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <i className="pi pi-times text-xs" />
          </button>
        </div>

        {errorMsg && (
          <div className="mb-4 flex items-start gap-2 rounded-lg border border-rose-500/20 bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-400">
            <i className="pi pi-exclamation-circle text-sm mt-0.5 shrink-0" />
            <span className="flex-1 font-medium">{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              data-pr-tooltip={t('common.close')}
              className="text-rose-500/70 hover:text-rose-500 cursor-pointer"
            >
              <i className="pi pi-times text-xs" />
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Title */}
          <div>
            <label
              htmlFor={titleId}
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              {t('taskModal.titleLabel')} <span className="text-rose-500 font-bold ml-0.5">*</span>
            </label>
            <InputText
              id={titleId}
              required
              autoFocus
              value={title}
              invalid={isTitleInvalid}
              aria-invalid={isTitleInvalid}
              aria-describedby={isTitleInvalid ? titleErrorId : undefined}
              onBlur={() => setTouched(true)}
              onChange={(e) => {
                setTitle(e.target.value)
                if (touched) setTouched(true)
              }}
              placeholder={t('taskModal.titlePlaceholder')}
            />
            {isTitleInvalid && (
              <p
                id={titleErrorId}
                role="status"
                className="text-[11px] text-rose-500 mt-1 flex items-center gap-1 font-medium"
              >
                <i className="pi pi-exclamation-circle text-[10px]" />{' '}
                {t('taskModal.titleRequired')}
              </p>
            )}
          </div>

          {/* Description */}
          <div>
            <label
              htmlFor={descId}
              className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
            >
              {t('taskModal.descriptionLabel')}
            </label>
            <InputTextarea
              id={descId}
              rows={3}
              autoResize
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t('taskModal.descriptionPlaceholder')}
            />
          </div>

          {/* Status & Priority */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor={statusId}
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                {t('taskModal.statusLabel')}{' '}
                <span className="text-rose-500 font-bold ml-0.5">*</span>
              </label>
              <Dropdown
                inputId={statusId}
                value={status}
                options={statusOptions}
                onChange={(e) => setStatus(e.value as TaskStatus)}
                itemTemplate={statusOptionTemplate}
                valueTemplate={(opt) => statusOptionTemplate(opt)}
                appendTo={document.body}
              />
            </div>

            <div>
              <label
                htmlFor={priorityId}
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                {t('taskModal.priorityLabel')}{' '}
                <span className="text-rose-500 font-bold ml-0.5">*</span>
              </label>
              <Dropdown
                inputId={priorityId}
                value={priority}
                options={priorityOptions}
                onChange={(e) => setPriority(e.value as TaskPriority)}
                itemTemplate={priorityOptionTemplate}
                valueTemplate={(opt) => priorityOptionTemplate(opt)}
                appendTo={document.body}
              />
            </div>
          </div>

          {/* Due Date & Project */}
          <div className={`grid ${isRecurring ? 'grid-cols-1' : 'grid-cols-2'} gap-3`}>
            {!isRecurring && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label
                    htmlFor={dueDateId}
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    {t('taskModal.dueDateLabel')}
                  </label>
                  {dueDate && (
                    <button
                      type="button"
                      onClick={() => setDueDate(null)}
                      className="text-[10px] text-slate-400 hover:text-rose-500 flex items-center gap-1 transition-colors cursor-pointer"
                      title={t('common.clear') || 'Clear'}
                    >
                      <i className="pi pi-times text-[9px]" />
                      <span>{t('common.clear') || 'Hapus'}</span>
                    </button>
                  )}
                </div>
                <Calendar
                  inputId={dueDateId}
                  value={dueDate}
                  onChange={(e) => setDueDate((e.value as Date) || null)}
                  showTime
                  hourFormat="24"
                  dateFormat="dd/mm/yy"
                  locale={locale}
                  placeholder={t('taskModal.dueDateLabel')}
                  className="w-full text-xs"
                  showIcon
                  touchUI={false}
                  showButtonBar
                  appendTo={document.body}
                />
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor={projectIdInput}
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  {t('taskModal.projectLabel')}
                </label>
                <button
                  type="button"
                  onClick={() => setIsCreateProjectOpen(true)}
                  data-pr-tooltip={t('taskModal.createNewProject')}
                  className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-500 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <i className="pi pi-plus text-[9px]" />
                  {t('taskModal.createNewProject')}
                </button>
              </div>
              <Dropdown
                inputId={projectIdInput}
                value={projectId}
                options={projectOptions}
                onChange={(e) => setProjectId((e.value as number | null) ?? null)}
                filter={projects.length > 5}
                showClear={projectId !== null}
                placeholder={t('taskModal.noProjectOption')}
                itemTemplate={(opt) => projectOptionTemplate(opt, t('taskModal.noProjectOption'))}
                valueTemplate={(opt) => projectOptionTemplate(opt, t('taskModal.noProjectOption'))}
                appendTo={document.body}
              />
            </div>
          </div>

          {/* Repeat / Recurrence Task Section */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-3 transition-all duration-200">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors ${
                    isRecurring
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <i className="pi pi-sync text-xs" />
                </div>
                <div>
                  <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 block">
                    {t('taskModal.repeatTaskLabel')}
                  </span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 block">
                    {t('taskModal.repeatTaskHelp')}
                  </span>
                </div>
              </div>

              <InputSwitch
                checked={isRecurring}
                onChange={(e) => setIsRecurring(Boolean(e.value))}
                aria-label={t('taskModal.repeatTaskLabel')}
              />
            </div>

            {isRecurring && (
              <div className="mt-3 pt-3 border-t border-slate-200/80 dark:border-slate-800/80 space-y-3 animate-fade-in">
                {/* Pattern selector */}
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    {t('taskModal.repeatPatternLabel')}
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

                {/* Interval & End Date */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor={intervalId}
                      className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
                    >
                      {t('taskModal.repeatIntervalLabel')}
                    </label>
                    <InputNumber
                      inputId={intervalId}
                      value={recurrenceInterval}
                      onValueChange={(e) =>
                        setRecurrenceInterval(Math.max(1, Number(e.value) || 1))
                      }
                      min={1}
                      max={365}
                      showButtons
                      buttonLayout="horizontal"
                      decrementButtonIcon="pi pi-minus text-[10px]"
                      incrementButtonIcon="pi pi-plus text-[10px]"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                        {t('taskModal.repeatEndDateLabel')}
                      </label>
                      {recurrenceEndDate && (
                        <button
                          type="button"
                          onClick={() => setRecurrenceEndDate(null)}
                          className="text-[10px] text-slate-400 hover:text-rose-500 flex items-center gap-1 transition-colors cursor-pointer"
                          title={t('common.clear') || 'Clear'}
                        >
                          <i className="pi pi-times text-[9px]" />
                          <span>{t('common.clear') || 'Hapus'}</span>
                        </button>
                      )}
                    </div>
                    <Calendar
                      value={recurrenceEndDate}
                      onChange={(e) => setRecurrenceEndDate((e.value as Date) || null)}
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

          {/* Checklist Subtasks */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor={newSubtaskId}
                className="block text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                {t('tasks.checklist')}
                {subtasks.length > 0 && (
                  <span className="ml-1.5 px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800/60">
                    {subtasks.length}
                  </span>
                )}
              </label>
            </div>

            {/* Subtask Items */}
            {subtasks.length > 0 && (
              <div className="space-y-1.5 mb-2 max-h-36 overflow-y-auto pr-0.5">
                {subtasks.map((st) => (
                  <div
                    key={st.id}
                    className="group flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-slate-950/60 hover:bg-slate-100/80 dark:hover:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs transition-colors"
                  >
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      <i className="pi pi-check-square text-xs text-indigo-500 dark:text-indigo-400 shrink-0" />
                      <span className="truncate text-slate-800 dark:text-slate-200">
                        {st.title}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 ml-2">
                      <button
                        type="button"
                        onClick={() => handleToggleSubtaskSkippable(st.id)}
                        title={
                          (st.is_skippable ?? true)
                            ? t('recurring.form.subtaskSkippableTooltip')
                            : t('recurring.form.subtaskMandatoryTooltip')
                        }
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold border transition-colors cursor-pointer flex items-center gap-1 ${
                          (st.is_skippable ?? true)
                            ? 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:border-slate-300'
                            : 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-800'
                        }`}
                      >
                        <i
                          className={`pi ${(st.is_skippable ?? true) ? 'pi-check' : 'pi-lock'} text-[8px]`}
                        />
                        {(st.is_skippable ?? true)
                          ? t('recurring.form.skippableBadge')
                          : t('recurring.form.mandatoryBadge')}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleRemoveSubtask(st.id)}
                        data-pr-tooltip={t('taskDrawer.deleteSubtaskTooltip')}
                        className="p-1 text-slate-400 hover:text-rose-500 dark:hover:text-rose-400 opacity-70 group-hover:opacity-100 transition-opacity cursor-pointer"
                      >
                        <i className="pi pi-times text-[10px]" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Add Subtask Input */}
            <div className="space-y-1.5">
              <div className="flex gap-2">
                <InputText
                  id={newSubtaskId}
                  value={newSubtaskTitle}
                  onChange={(e) => setNewSubtaskTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                      e.preventDefault()
                      handleAddSubtask()
                    }
                  }}
                  placeholder={t('taskDrawer.addSubtaskPlaceholder')}
                />
                <button
                  type="button"
                  onClick={handleAddSubtask}
                  disabled={!newSubtaskTitle.trim()}
                  data-pr-tooltip={t('taskDrawer.addSubtaskTooltip')}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 disabled:opacity-50 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                >
                  <i className="pi pi-plus text-[10px]" />
                  {t('taskDrawer.add')}
                </button>
              </div>
              <div className="flex items-center justify-between px-0.5">
                <label htmlFor={skippableId} className="flex items-center gap-2 cursor-pointer select-none">
                  <Checkbox
                    inputId={skippableId}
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
            </div>
          </div>

          {/* Tags & Today's Focus */}
          <div className="space-y-3 pt-1">
            <div>
              <label
                htmlFor={tagsId}
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
              >
                {t('taskModal.tagsLabel')}
              </label>
              <Chips
                inputId={tagsId}
                value={tags}
                onChange={(e) => setTags((e.value || []).map((v) => v.trim().toLowerCase()).filter(Boolean))}
                separator=","
                addOnBlur
                allowDuplicate={false}
                placeholder={t('taskModal.tagsPlaceholder')}
                className="w-full"
              />
            </div>

            <label htmlFor={focusId} className="flex items-center gap-2 cursor-pointer select-none">
              <Checkbox
                inputId={focusId}
                checked={isFocus}
                onChange={(e) => setIsFocus(Boolean(e.checked))}
              />
              <span className="text-xs text-amber-500 dark:text-amber-400 flex items-center gap-1 font-medium">
                <i className="pi pi-star-fill text-[10px]" /> {t('dashboard.todaysFocus')}
              </span>
            </label>
          </div>

          {/* Footer Buttons */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={handleClose}
              data-pr-tooltip={t('common.cancel')}
              className="px-3 py-1.5 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={createTaskMutation.isPending || !title.trim()}
              data-pr-tooltip={t('taskModal.submit')}
              className="px-4 py-1.5 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg disabled:opacity-50 flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
            >
              {createTaskMutation.isPending && <i className="pi pi-spin pi-spinner text-xs" />}
              {t('taskModal.submit')}
            </button>
          </div>
        </form>
      </div>

      {/* Inline Project Modal */}
      <ProjectModal
        isOpen={isCreateProjectOpen}
        onClose={() => setIsCreateProjectOpen(false)}
        onSuccess={(created) => setProjectId(created.id)}
      />
    </div>
  )
}
