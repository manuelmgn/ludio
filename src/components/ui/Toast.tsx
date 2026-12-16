"use client"

import React, { useEffect, useRef } from "react"
import { AlertCircle, AlertTriangle, CheckCircle2, Info, Loader2, X } from "lucide-react"
import { useLanguage } from "@/contexts/LanguageContext"
import { cn } from "./GlassPanel"

export type ToastStatus = "loading" | "success" | "error" | "warning" | "info"

export interface ToastItem {
  id: string
  status: ToastStatus
  message: string
  /** Auto-dismiss duration in ms; `null` keeps the toast visible until updated or closed. */
  durationMs?: number | null
}

const STATUS_STYLES: Record<
  ToastStatus,
  {
    container: string
    iconClass: string
    Icon: typeof Info
    spin?: boolean
    role: "status" | "alert"
  }
> = {
  loading: {
    container: "bg-surface-elevated/95 border-separator-strong text-foreground",
    iconClass: "text-primary-text",
    Icon: Loader2,
    spin: true,
    role: "status",
  },
  success: {
    container: "bg-[#122419]/95 border-[#30d158]/40 text-[#86efac]",
    iconClass: "text-[#30d158]",
    Icon: CheckCircle2,
    role: "status",
  },
  error: {
    container: "bg-[#2a1314]/95 border-danger/45 text-[#ff9a93]",
    iconClass: "text-danger",
    Icon: AlertCircle,
    role: "alert",
  },
  warning: {
    container: "bg-[#291e0e]/95 border-[#ff9f0a]/45 text-[#ffbe4d]",
    iconClass: "text-[#ff9f0a]",
    Icon: AlertTriangle,
    role: "status",
  },
  info: {
    container: "bg-[#18182e]/95 border-primary-border text-[#c7c6ff]",
    iconClass: "text-primary-text",
    Icon: Info,
    role: "status",
  },
}

export interface ToastProps {
  status: ToastStatus
  message: string
  onDismiss?: () => void
  onPause?: () => void
  onResume?: () => void
  className?: string
}

/**
 * Single reusable Toast UI component for the entire app supporting
 * `loading`, `success`, `error`, `warning`, and `info` states.
 */
export function Toast({
  status,
  message,
  onDismiss,
  onPause,
  onResume,
  className,
}: ToastProps) {
  const { t } = useLanguage()
  const { container, iconClass, Icon, spin, role } = STATUS_STYLES[status]

  return (
    <div
      role={role}
      aria-live={role === "alert" ? "assertive" : "polite"}
      onMouseEnter={onPause}
      onMouseLeave={onResume}
      onFocus={onPause}
      onBlur={onResume}
      className={cn(
        "toast-enter pointer-events-auto inline-flex items-center gap-2.5 rounded-2xl border px-3.5 py-2.5 text-xs font-sans shadow-xl shadow-black/50 backdrop-blur-xl max-w-[min(calc(100vw-2rem),24rem)]",
        container,
        className
      )}
    >
      <Icon
        className={cn("w-4 h-4 shrink-0", iconClass, spin && "animate-spin")}
        aria-hidden="true"
      />
      <span className="leading-snug break-words">{message}</span>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label={t("close")}
          className="ml-0.5 p-1 rounded-lg text-current/70 hover:text-current hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  )
}

interface ToastViewportProps {
  toasts: ToastItem[]
  onDismiss: (id: string) => void
  onPause: (id: string) => void
  onResume: (id: string) => void
}

/**
 * Top-layer viewport (`popover="manual"`) so toasts remain visible even above
 * native `<dialog>` modals, with graceful fallback on older browsers.
 */
export function ToastViewport({
  toasts,
  onDismiss,
  onPause,
  onResume,
}: ToastViewportProps) {
  const { t } = useLanguage()
  const viewportRef = useRef<HTMLDivElement>(null)
  const hasToasts = toasts.length > 0
  const latestKey = toasts.map((item) => `${item.id}:${item.status}:${item.message}`).join("|")

  useEffect(() => {
    const el = viewportRef.current as (HTMLDivElement & {
      showPopover?: () => void
      hidePopover?: () => void
    }) | null
    if (!el || typeof el.showPopover !== "function" || typeof el.hidePopover !== "function") {
      return
    }

    if (hasToasts) {
      try {
        const isOpen = el.matches(":popover-open")
        // Re-promote above any open native <dialog> in the top layer
        if (isOpen && document.querySelector("dialog[open]")) {
          el.hidePopover()
        }
        if (!el.matches(":popover-open")) {
          el.showPopover()
        }
      } catch {
        // Ignore if element is detached or popover state transition is interrupted
      }
    } else {
      try {
        if (el.matches(":popover-open")) {
          el.hidePopover()
        }
      } catch {
        // Ignore if already hidden
      }
    }
  }, [hasToasts, latestKey])

  return (
    <div
      ref={viewportRef}
      {...({ popover: "manual" } as Record<string, string>)}
      role="region"
      aria-label={t("toast_region_label")}
      className={cn(
        "dex-toast-viewport fixed inset-x-0 top-[calc(0.75rem+env(safe-area-inset-top,0px))] bottom-auto md:top-auto md:inset-x-auto md:right-5 md:bottom-5 z-[100] m-0 p-0 border-0 bg-transparent overflow-visible pointer-events-none",
        !hasToasts && "hidden"
      )}
    >
      <div className="flex flex-col items-center md:items-end gap-2 px-3 md:px-0">
        {toasts.map((item) => (
          <Toast
            key={item.id}
            status={item.status}
            message={item.message}
            onDismiss={() => onDismiss(item.id)}
            onPause={() => onPause(item.id)}
            onResume={() => onResume(item.id)}
          />
        ))}
      </div>
    </div>
  )
}
