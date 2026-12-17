import { Dropdown } from 'primereact/dropdown'
import { InputTextarea } from 'primereact/inputtextarea'
import React, { useId, useMemo, useState } from 'react'

import { getPriorityOptions, priorityOptionTemplate } from '@/features/tasks/TaskFormOptionTemplates'
import { useTranslation } from '@/i18n'
import type { ConvertToTaskPayload, Note, TaskPriority } from '@/types'

interface ConvertToTaskModalProps {
  note: Note | null
  isOpen: boolean
  isPending?: boolean
  onClose: () => void
  onConvert: (noteId: number, payload: ConvertToTaskPayload) => Promise<void>
}

export const ConvertToTaskModal: React.FC<ConvertToTaskModalProps> = ({
  note,
  isOpen,
  isPending = false,
  onClose,
  onConvert
}) => {
  const { t } = useTranslation()
  const priorityId = useId()
  const subtasksId = useId()

  const [priority, setPriority] = useState<TaskPriority>('medium')
  const [subtasksInput, setSubtasksInput] = useState('')
  const [localSubmitting, setLocalSubmitting] = useState(false)

  const priorityOptions = useMemo(() => getPriorityOptions(t), [t])

  if (!isOpen || !note) return null

  const isSubmitting = isPending || localSubmitting

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLocalSubmitting(true)

    const subtasks = subtasksInput
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)

    try {
      await onConvert(note.id, {
        priority,
        subtasks
      })
      onClose()
    } finally {
      setLocalSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/45 dark:bg-slate-950/75 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl text-slate-900 dark:text-slate-100">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800 mb-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <i className="pi pi-arrow-up-right text-indigo-500 dark:text-indigo-400" />
            {t('convertModal.title')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            title={t('common.close')}
            className="p-1 rounded text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <i className="pi pi-times text-xs" />
          </button>
        </div>

        <div className="mb-4 p-3 rounded-lg bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800/80">
          <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 line-clamp-2">
            {note.title}
          </p>
          {note.content && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-3 mt-1 leading-relaxed">
              {note.content}
            </p>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor={priorityId}
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              {t('convertModal.priorityLabel')}{' '}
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

          <div>
            <label
              htmlFor={subtasksId}
              className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
            >
              {t('tasks.checklist')}
            </label>
            <InputTextarea
              id={subtasksId}
              rows={4}
              autoResize
              value={subtasksInput}
              onChange={(e) => setSubtasksInput(e.target.value)}
              placeholder={t('convertModal.checklistPlaceholder')}
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-1.5 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg disabled:opacity-50 flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
            >
              {isSubmitting && <i className="pi pi-spin pi-spinner text-xs" />}
              {t('convertModal.submit')}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
