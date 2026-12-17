import { type Project, STATUS_COLORS, type TaskPriority, type TaskStatus } from '@/types'

export interface StatusSelectOption {
  label: string
  value: TaskStatus
}

export interface PrioritySelectOption {
  label: string
  value: TaskPriority
}

export interface ProjectSelectOption {
  label: string
  value: number | null
  color?: string
}

const PRIORITY_ICON_META: Record<TaskPriority, { icon: string; colorClass: string }> = {
  urgent: { icon: 'pi-exclamation-triangle', colorClass: 'text-rose-500 dark:text-rose-400' },
  high: { icon: 'pi-angle-double-up', colorClass: 'text-amber-500 dark:text-amber-400' },
  medium: { icon: 'pi-minus', colorClass: 'text-blue-500 dark:text-blue-400' },
  low: { icon: 'pi-angle-down', colorClass: 'text-slate-400 dark:text-slate-500' }
}

export const getStatusOptions = (
  t: (key: string) => string,
  includeDone = true
): StatusSelectOption[] => {
  const base: TaskStatus[] = includeDone
    ? ['backlog', 'todo', 'in_progress', 'review', 'done']
    : ['backlog', 'todo', 'in_progress', 'review']
  return base.map((status) => ({
    value: status,
    label: t(`tasks.status.${status}`)
  }))
}

export const getPriorityOptions = (t: (key: string) => string): PrioritySelectOption[] => {
  const priorities: TaskPriority[] = ['low', 'medium', 'high', 'urgent']
  return priorities.map((priority) => ({
    value: priority,
    label: t(`tasks.priority.${priority}`)
  }))
}

export const getProjectOptions = (
  projects: Project[],
  noProjectLabel: string
): ProjectSelectOption[] => [
  { label: noProjectLabel, value: null },
  ...projects.map((p) => ({
    label: p.name,
    value: p.id,
    color: p.color || '#6366f1'
  }))
]

export const statusOptionTemplate = (option: StatusSelectOption | null) => {
  if (!option) return null
  const dotColor = STATUS_COLORS[option.value]?.dot || 'bg-slate-400'
  return (
    <span className="inline-flex items-center gap-2 min-w-0">
      <span className={`w-2 h-2 rounded-full shrink-0 ${dotColor}`} />
      <span className="truncate">{option.label}</span>
    </span>
  )
}

export const priorityOptionTemplate = (option: PrioritySelectOption | null) => {
  if (!option) return null
  const meta = PRIORITY_ICON_META[option.value] || PRIORITY_ICON_META.medium
  return (
    <span className="inline-flex items-center gap-2 min-w-0">
      <i className={`pi ${meta.icon} text-[11px] shrink-0 ${meta.colorClass}`} />
      <span className="truncate">{option.label}</span>
    </span>
  )
}

export const projectOptionTemplate = (
  option: ProjectSelectOption | null,
  placeholder?: string
) => {
  if (!option) {
    return <span className="text-slate-400 dark:text-slate-500">{placeholder || ''}</span>
  }
  if (option.value === null) {
    return (
      <span className="inline-flex items-center gap-2 min-w-0 text-slate-500 dark:text-slate-400">
        <i className="pi pi-folder-open text-[11px] shrink-0" />
        <span className="truncate">{option.label}</span>
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-2 min-w-0">
      <span
        className="w-2 h-2 rounded-full shrink-0"
        style={{ backgroundColor: option.color || '#6366f1' }}
      />
      <span className="truncate">{option.label}</span>
    </span>
  )
}

export const getPriorityBadgeMeta = (priority: TaskPriority) =>
  PRIORITY_ICON_META[priority] || PRIORITY_ICON_META.medium
