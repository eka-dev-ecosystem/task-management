import type {
  CreateTaskActivityPayload,
  CreateTaskCommentPayload,
  CreateTaskPayload,
  LogProgressPayload,
  Subtask,
  Task,
  TaskActivity,
  TaskComment,
  TaskCursorResponse,
  TaskFilterParams,
  UpdateTaskCommentPayload,
  UpdateTaskPayload
} from '@/types'

import { apiClient } from './client'

export const taskApi = {
  getAll: (params?: TaskFilterParams) =>
    apiClient.get<Task[] | TaskCursorResponse>('/api/v1/tasks', { params }),

  getById: (id: number) => apiClient.get<Task>(`/api/v1/tasks/${id}`),

  create: (payload: CreateTaskPayload) => apiClient.post<Task>('/api/v1/tasks', payload),

  update: (id: number, payload: UpdateTaskPayload) =>
    apiClient.put<Task>(`/api/v1/tasks/${id}`, payload),

  delete: (id: number) => apiClient.delete(`/api/v1/tasks/${id}`),

  logProgress: (id: number, payload: LogProgressPayload) =>
    apiClient.post<Task>(`/api/v1/tasks/${id}/progress`, payload),

  toggleFocus: (id: number) => apiClient.post<Task>(`/api/v1/tasks/${id}/focus`),

  createSubtask: (
    taskId: number,
    payload: { title: string; description?: string; due_date?: string | null; is_skippable?: boolean } | string
  ) => {
    const body = typeof payload === 'string' ? { title: payload } : payload
    return apiClient.post<Subtask>(`/api/v1/tasks/${taskId}/subtasks`, body)
  },

  updateSubtask: (
    taskId: number,
    subtaskId: number,
    payload: {
      title?: string
      description?: string
      is_completed?: boolean
      is_cancelled?: boolean
      is_skippable?: boolean
      due_date?: string | null
    }
  ) => apiClient.put<Subtask>(`/api/v1/tasks/${taskId}/subtasks/${subtaskId}`, payload),

  deleteSubtask: (taskId: number, subtaskId: number) =>
    apiClient.delete(`/api/v1/tasks/${taskId}/subtasks/${subtaskId}`),

  reorderSubtasks: (taskId: number, subtaskIds: number[]) =>
    apiClient.put<Subtask[]>(`/api/v1/tasks/${taskId}/subtasks/reorder`, {
      subtask_ids: subtaskIds
    }),

  getActivities: (taskId: number) =>
    apiClient.get<TaskActivity[]>(`/api/v1/tasks/${taskId}/activities`),

  createActivity: (taskId: number, payload: CreateTaskActivityPayload) =>
    apiClient.post<TaskActivity>(`/api/v1/tasks/${taskId}/activities`, payload),

  getComments: (taskId: number, unresolvedOnly = false) =>
    apiClient.get<TaskComment[]>(`/api/v1/tasks/${taskId}/comments`, {
      params: unresolvedOnly ? { unresolved_only: true } : undefined
    }),

  createComment: (taskId: number, payload: CreateTaskCommentPayload) =>
    apiClient.post<TaskComment>(`/api/v1/tasks/${taskId}/comments`, payload),

  updateComment: (taskId: number, commentId: number, payload: UpdateTaskCommentPayload) =>
    apiClient.put<TaskComment>(`/api/v1/tasks/${taskId}/comments/${commentId}`, payload),

  resolveComment: (taskId: number, commentId: number, isResolved: boolean) =>
    apiClient.post<TaskComment>(`/api/v1/tasks/${taskId}/comments/${commentId}/resolve`, {
      is_resolved: isResolved
    }),

  deleteComment: (taskId: number, commentId: number) =>
    apiClient.delete(`/api/v1/tasks/${taskId}/comments/${commentId}`),

  getMetrics: (projectId?: number) =>
    apiClient.get<TaskStatusMetrics>('/api/v1/tasks/metrics', {
      params: projectId ? { project_id: projectId } : undefined
    })
}

export interface TaskStatusMetrics {
  total: number
  todo: number
  in_progress: number
  review: number
  backlog: number
  done: number
}
