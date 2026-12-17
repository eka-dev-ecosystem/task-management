import { useEffect } from 'react'

import { apiBaseUrl } from '@/api/client'
import { appToast } from '@/components'
import { reminderKeys } from '@/hooks/useRemindersQuery'
import { queryClient } from '@/queryClient'
import { useAuthStore } from '@/stores'
import type { Reminder } from '@/types'
import { logger } from '@/utils'

let activeEventSource: EventSource | null = null
let activeToken: string | null = null
let activeUserId: string | null = null

const SSE_NAMED_EVENTS = [
  'reminder:triggered',
  'task:due_warning',
  'task:created',
  'task:updated',
  'task:deleted',
  'task:activity_created',
  'task:recurrence_created'
] as const

const recentSelfMutatedTasks = new Map<number, number>()
const pendingTaskInvalidations = new Map<
  number,
  { timer: ReturnType<typeof setTimeout>; includeUpdated: boolean; includeActivity: boolean }
>()

/**
 * Suppresses redundant SSE refetches for a short window after this tab mutated a task.
 */
export const markTaskLocallyUpdated = (taskId: number, ttlMs = 1500) => {
  recentSelfMutatedTasks.set(taskId, Date.now() + ttlMs)
}

const isRecentlySelfMutated = (taskId: number): boolean => {
  const expiresAt = recentSelfMutatedTasks.get(taskId)
  if (!expiresAt) return false
  if (Date.now() > expiresAt) {
    recentSelfMutatedTasks.delete(taskId)
    return false
  }
  return true
}

const invalidateTaskEcosystem = () => {
  queryClient.invalidateQueries({ queryKey: ['tasks'] })
  queryClient.invalidateQueries({ queryKey: ['projects'] })
  queryClient.invalidateQueries({ queryKey: ['calendar'] })
  queryClient.invalidateQueries({ queryKey: ['recurring-tasks'] })
  queryClient.invalidateQueries({ queryKey: ['workspace-stats'] })
}

const scheduleTaskInvalidation = (
  taskId: number,
  opts: { includeUpdated?: boolean; includeActivity?: boolean }
) => {
  if (isRecentlySelfMutated(taskId)) return
  const existing = pendingTaskInvalidations.get(taskId)
  if (existing) {
    clearTimeout(existing.timer)
  }
  const includeUpdated = Boolean(existing?.includeUpdated || opts.includeUpdated)
  const includeActivity = Boolean(existing?.includeActivity || opts.includeActivity)
  const timer = setTimeout(() => {
    pendingTaskInvalidations.delete(taskId)
    queryClient.invalidateQueries({ queryKey: ['tasks', 'detail', taskId] })
    if (includeActivity) {
      queryClient.invalidateQueries({ queryKey: ['tasks', 'activities', taskId] })
    }
    if (includeUpdated) {
      queryClient.invalidateQueries({ queryKey: ['tasks', 'comments', taskId] })
      queryClient.invalidateQueries({ queryKey: ['workspace-stats'] })
    }
    queryClient.invalidateQueries({ queryKey: ['tasks', 'list'] })
    queryClient.invalidateQueries({ queryKey: ['tasks', 'infinite'] })
  }, 200)
  pendingTaskInvalidations.set(taskId, { timer, includeUpdated, includeActivity })
}

const handleRealtimeEvent = (eventType: string, rawData: unknown) => {
  if (eventType === 'reminder:triggered') {
    const reminder = rawData as Reminder
    queryClient.invalidateQueries({ queryKey: reminderKeys.all })
    queryClient.invalidateQueries({ queryKey: ['workspace-stats'] })

    if (reminder?.title) {
      appToast.info(`⏰ Reminder: ${reminder.title}`)

      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        new Notification(reminder.title, {
          body: reminder.description || 'You have a scheduled reminder due now.',
          icon: '/favicon.ico'
        })
      }
    }
    return
  }

  if (eventType === 'task:due_warning') {
    const taskData = (rawData || {}) as { task_id?: number; title?: string }
    queryClient.invalidateQueries({ queryKey: ['tasks'] })

    const taskTitle = taskData.title || 'Task'
    const toastMsg = `⚠️ Deadline Mendekati: ${taskTitle}`
    const bodyMsg = 'Tugas ini mendekati batas tenggat waktu (due date).'

    appToast.warn(toastMsg)

    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'granted'
    ) {
      new Notification(toastMsg, {
        body: bodyMsg,
        icon: '/favicon.ico'
      })
    }
    return
  }

  if (eventType === 'task:updated' || eventType === 'task:activity_created') {
    const taskId = (rawData as { task_id?: number } | null)?.task_id
    if (typeof taskId === 'number') {
      scheduleTaskInvalidation(taskId, {
        includeUpdated: eventType === 'task:updated',
        includeActivity: eventType === 'task:activity_created'
      })
    } else {
      invalidateTaskEcosystem()
    }
    return
  }

  if (
    eventType === 'task:created' ||
    eventType === 'task:deleted' ||
    eventType === 'task:recurrence_created'
  ) {
    invalidateTaskEcosystem()
  }
}

const closeActiveEventSource = () => {
  if (activeEventSource) {
    activeEventSource.close()
    activeEventSource = null
  }
}

const connectEventSource = (token: string, userId: string) => {
  closeActiveEventSource()

  activeToken = token
  activeUserId = userId

  const sseUrl = `${apiBaseUrl}/api/v1/realtime/sse/events?token=${encodeURIComponent(token)}`
  const es = new EventSource(sseUrl)
  activeEventSource = es

  // Backend emits named SSE events (event: <type>\ndata: <json>\n\n)
  for (const eventName of SSE_NAMED_EVENTS) {
    es.addEventListener(eventName, (event) => {
      try {
        const parsed = JSON.parse((event as MessageEvent).data)
        handleRealtimeEvent(eventName, parsed)
      } catch {
        // Ignore malformed SSE payload
      }
    })
  }

  // Fallback for unnamed SSE messages containing { type, data }
  es.onmessage = (event) => {
    try {
      const parsed = JSON.parse(event.data) as { type?: string; data?: unknown }
      if (parsed?.type) {
        handleRealtimeEvent(parsed.type, parsed.data)
      }
    } catch {
      // Non-JSON SSE ping/keep-alive message
    }
  }

  es.onerror = () => {
    // Reconnection is automatically handled by browser's EventSource; ensureRealtimeConnected handles closed states
  }
}

/**
 * Ensures the SSE EventSource connection is alive for the authenticated session.
 * Recreates the stream if the browser closed it while suspended or offline.
 */
export const ensureRealtimeConnected = (): void => {
  const { token, user } = useAuthStore.getState()
  const userId = user?.id
  if (!token || !userId) return

  if (
    activeEventSource &&
    activeToken === token &&
    activeUserId === userId &&
    activeEventSource.readyState !== EventSource.CLOSED
  ) {
    return
  }

  logger.info('Re-establishing SSE realtime connection', { userId })
  connectEventSource(token, userId)
}

export const useRealtimeReminders = () => {
  const token = useAuthStore((state) => state.token)
  const userId = useAuthStore((state) => state.user?.id)

  useEffect(() => {
    // If user is not authenticated, teardown any active connection
    if (!token || !userId) {
      closeActiveEventSource()
      activeToken = null
      activeUserId = null
      return
    }

    // Request browser notification permission if available
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'default') {
        Notification.requestPermission().catch(() => {})
      }
    }

    // If already connected with the same session, reuse existing connection
    if (
      activeEventSource &&
      activeToken === token &&
      activeUserId === userId &&
      activeEventSource.readyState !== EventSource.CLOSED
    ) {
      return
    }

    connectEventSource(token, userId)
  }, [token, userId])
}
