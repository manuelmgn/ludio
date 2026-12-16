"use client"

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react"
import { ToastViewport, type ToastItem, type ToastStatus } from "@/components/ui/Toast"

export interface ShowToastOptions {
  /** Optional stable ID to update an existing toast in place (e.g. loading -> success). */
  id?: string
  status: ToastStatus
  message: string
  /** Auto-dismiss duration in ms. Defaults by status; pass `null` for persistent. */
  durationMs?: number | null
}

interface ToastContextValue {
  showToast: (options: ShowToastOptions) => string
  dismissToast: (id: string) => void
  clearToasts: () => void
}

const DEFAULT_DURATION_BY_STATUS: Record<ToastStatus, number | null> = {
  loading: null,
  success: 2200,
  info: 2800,
  warning: 3800,
  error: 4500,
}

const MAX_VISIBLE_TOASTS = 3

const ToastContext = createContext<ToastContextValue | null>(null)

function announceWithAriaNotify(message: string) {
  if (typeof document === "undefined") return
  const doc = document as Document & {
    ariaNotify?: (text: string, options?: { priority?: "normal" | "high" }) => void
  }
  if (typeof doc.ariaNotify === "function") {
    try {
      doc.ariaNotify(message)
    } catch {
      // Fall back silently to live region
    }
  }
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())
  const durationsRef = useRef<Map<string, number>>(new Map())
  const nextIdRef = useRef(0)

  const clearTimer = useCallback((id: string) => {
    const existing = timersRef.current.get(id)
    if (existing) {
      clearTimeout(existing)
      timersRef.current.delete(id)
    }
  }, [])

  const dismissToast = useCallback(
    (id: string) => {
      clearTimer(id)
      durationsRef.current.delete(id)
      setToasts((prev) => prev.filter((t) => t.id !== id))
    },
    [clearTimer]
  )

  const scheduleDismiss = useCallback(
    (id: string, durationMs: number | null) => {
      clearTimer(id)
      if (durationMs == null) {
        durationsRef.current.delete(id)
        return
      }
      durationsRef.current.set(id, durationMs)
      const timer = setTimeout(() => {
        timersRef.current.delete(id)
        durationsRef.current.delete(id)
        setToasts((prev) => prev.filter((t) => t.id !== id))
      }, durationMs)
      timersRef.current.set(id, timer)
    },
    [clearTimer]
  )

  const pauseToast = useCallback(
    (id: string) => {
      clearTimer(id)
    },
    [clearTimer]
  )

  const resumeToast = useCallback(
    (id: string) => {
      const remaining = durationsRef.current.get(id)
      if (remaining != null) {
        scheduleDismiss(id, remaining)
      }
    },
    [scheduleDismiss]
  )

  const showToast = useCallback(
    ({ id: explicitId, status, message, durationMs }: ShowToastOptions) => {
      const id = explicitId ?? `toast-${++nextIdRef.current}`
      const effectiveDuration =
        durationMs === undefined ? DEFAULT_DURATION_BY_STATUS[status] : durationMs

      setToasts((prev) => {
        const index = prev.findIndex((item) => item.id === id)
        const nextItem: ToastItem = { id, status, message, durationMs: effectiveDuration }
        if (index !== -1) {
          const copy = [...prev]
          copy[index] = nextItem
          return copy
        }
        const next = [...prev, nextItem]
        if (next.length > MAX_VISIBLE_TOASTS) {
          const removed = next.splice(0, next.length - MAX_VISIBLE_TOASTS)
          for (const item of removed) {
            clearTimer(item.id)
            durationsRef.current.delete(item.id)
          }
        }
        return next
      })

      scheduleDismiss(id, effectiveDuration)
      announceWithAriaNotify(message)
      return id
    },
    [clearTimer, scheduleDismiss]
  )

  const clearToasts = useCallback(() => {
    for (const timer of timersRef.current.values()) {
      clearTimeout(timer)
    }
    timersRef.current.clear()
    durationsRef.current.clear()
    setToasts([])
  }, [])

  useEffect(() => {
    const timers = timersRef.current
    const durations = durationsRef.current
    return () => {
      for (const timer of timers.values()) {
        clearTimeout(timer)
      }
      timers.clear()
      durations.clear()
    }
  }, [])

  const value = useMemo(
    () => ({ showToast, dismissToast, clearToasts }),
    [showToast, dismissToast, clearToasts]
  )

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ToastViewport
        toasts={toasts}
        onDismiss={dismissToast}
        onPause={pauseToast}
        onResume={resumeToast}
      />
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) {
    throw new Error("useToast must be used within a ToastProvider")
  }
  return ctx
}
