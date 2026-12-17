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

const invalidateTaskEcosystem = () => {
  queryClient.invalidateQueries({ queryKey: ['tasks'] })
  queryClient.invalidateQueries({ queryKey: ['projects'] })
  queryClient.invalidateQueries({ queryKey: ['calendar'] })
  queryClient.invalidateQueries({ queryKey: ['recurring-tasks'] })
  queryClient.invalidateQueries({ queryKey: ['workspace-stats'] })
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

  if (
    eventType === 'task:created' ||
    eventType === 'task:updated' ||
    eventType === 'task:deleted' ||
    eventType === 'task:activity_created' ||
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
