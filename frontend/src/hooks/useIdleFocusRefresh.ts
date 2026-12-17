import { useEffect, useRef } from 'react'

import { ensureRealtimeConnected } from '@/hooks/useRealtimeReminders'
import { queryClient } from '@/queryClient'
import { useAuthStore } from '@/stores'
import { logger } from '@/utils'

export interface UseIdleFocusRefreshOptions {
  /** Minimum idle / away duration (ms) before automatically refreshing active queries. Default: 2 minutes. */
  idleThresholdMs?: number
  /** Minimum cooldown (ms) between automatic refreshes to prevent rapid tab-switch spam. Default: 15 seconds. */
  cooldownMs?: number
}

const DEFAULT_IDLE_THRESHOLD_MS = 2 * 60 * 1000
const DEFAULT_COOLDOWN_MS = 15 * 1000
const HEARTBEAT_INTERVAL_MS = 30 * 1000

/**
 * Automatically refreshes active React Query data and heals SSE when the user returns
 * to the web app after being away/idle beyond `idleThresholdMs`, after device sleep,
 * or upon network reconnection.
 */
export const useIdleFocusRefresh = (options: UseIdleFocusRefreshOptions = {}) => {
  const { idleThresholdMs = DEFAULT_IDLE_THRESHOLD_MS, cooldownMs = DEFAULT_COOLDOWN_MS } = options
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated || Boolean(state.token))

  const awaySinceRef = useRef<number | null>(null)
  const lastRefreshAtRef = useRef<number>(0)
  const lastHeartbeatAtRef = useRef<number>(0)

  useEffect(() => {
    if (!isAuthenticated || typeof window === 'undefined' || typeof document === 'undefined') {
      return
    }

    lastRefreshAtRef.current = Date.now()
    lastHeartbeatAtRef.current = Date.now()

    const triggerRefreshIfNeeded = (
      reason: 'visibility' | 'focus' | 'online' | 'sleep-wake',
      force = false
    ) => {
      const now = Date.now()
      const awayMs = awaySinceRef.current ? now - awaySinceRef.current : 0
      const heartbeatGapMs = now - lastHeartbeatAtRef.current
      const elapsedSinceLastRefresh = now - lastRefreshAtRef.current

      const exceededIdle = awayMs >= idleThresholdMs || heartbeatGapMs >= idleThresholdMs

      if (!force && !exceededIdle) {
        awaySinceRef.current = null
        lastHeartbeatAtRef.current = now
        return
      }

      if (elapsedSinceLastRefresh < cooldownMs) {
        awaySinceRef.current = null
        lastHeartbeatAtRef.current = now
        return
      }

      lastRefreshAtRef.current = now
      awaySinceRef.current = null
      lastHeartbeatAtRef.current = now

      logger.info('Idle focus refresh triggered', { reason, awayMs, heartbeatGapMs })
      queryClient.invalidateQueries({ refetchType: 'active' })
      ensureRealtimeConnected()
    }

    const markAway = () => {
      if (awaySinceRef.current === null) {
        awaySinceRef.current = Date.now()
      }
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        markAway()
      } else if (document.visibilityState === 'visible') {
        triggerRefreshIfNeeded('visibility')
      }
    }

    const handleWindowBlur = () => {
      markAway()
    }

    const handleWindowFocus = () => {
      if (document.visibilityState === 'visible') {
        triggerRefreshIfNeeded('focus')
      }
    }

    const handleOnline = () => {
      triggerRefreshIfNeeded('online', true)
    }

    const heartbeatTimer = window.setInterval(() => {
      const now = Date.now()
      const gap = now - lastHeartbeatAtRef.current
      if (gap >= idleThresholdMs && document.visibilityState === 'visible') {
        triggerRefreshIfNeeded('sleep-wake')
      } else {
        lastHeartbeatAtRef.current = now
      }
    }, HEARTBEAT_INTERVAL_MS)

    document.addEventListener('visibilitychange', handleVisibilityChange)
    window.addEventListener('blur', handleWindowBlur)
    window.addEventListener('focus', handleWindowFocus)
    window.addEventListener('online', handleOnline)

    return () => {
      window.clearInterval(heartbeatTimer)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('blur', handleWindowBlur)
      window.removeEventListener('focus', handleWindowFocus)
      window.removeEventListener('online', handleOnline)
    }
  }, [isAuthenticated, idleThresholdMs, cooldownMs])
}
