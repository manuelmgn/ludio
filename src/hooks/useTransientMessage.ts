"use client"

import { useCallback, useEffect, useRef, useState } from "react"

/**
 * State hook for transient UI feedback (toasts/status banners) that automatically
 * clears after `autoDismissMs` and safely cleans up timers on re-trigger or unmount.
 */
export function useTransientMessage<T>(defaultDurationMs = 3000) {
  const [value, setValue] = useState<T | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const clear = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
    setValue(null)
  }, [])

  const show = useCallback(
    (nextValue: T, options?: { autoDismiss?: boolean; durationMs?: number }) => {
      if (timerRef.current) {
        clearTimeout(timerRef.current)
        timerRef.current = null
      }
      setValue(nextValue)
      if (options?.autoDismiss) {
        timerRef.current = setTimeout(() => {
          timerRef.current = null
          setValue(null)
        }, options.durationMs ?? defaultDurationMs)
      }
    },
    [defaultDurationMs]
  )

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [])

  return [value, show, clear] as const
}
