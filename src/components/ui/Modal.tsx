"use client"

import React, { useEffect, useId } from "react"
import { createPortal } from "react-dom"
import { X } from "lucide-react"
import { useLanguage } from "@/contexts/LanguageContext"
import { cn } from "./GlassPanel"

type ModalVariant = "dialog" | "sheet" | "fullscreen"

interface ModalProps {
  open: boolean
  onClose: () => void
  title?: React.ReactNode
  /** Extra header actions rendered before the close button. */
  headerActions?: React.ReactNode
  /**
   * dialog: centered card. sheet: centered on desktop, iOS bottom sheet on mobile.
   * fullscreen: covers the viewport (writer / expanded entry).
   */
  variant?: ModalVariant
  /** Tailwind max-width class for dialog/sheet on desktop. */
  widthClassName?: string
  children: React.ReactNode
  className?: string
}

const PANEL: Record<ModalVariant, string> = {
  dialog: "m-auto rounded-2xl max-h-[88dvh]",
  sheet: "mt-auto md:my-auto rounded-t-3xl md:rounded-2xl max-h-[92dvh] md:max-h-[88dvh]",
  fullscreen: "w-full h-dvh rounded-none",
}

// Tracks stacked modals so Escape only closes the topmost one and body scroll unlocks only when all close.
const modalStack: string[] = []
let savedBodyOverflow: string | null = null

/** Single accessible modal primitive: stacked Escape, scroll lock, backdrop click, portal. */
export function Modal({
  open,
  onClose,
  title,
  headerActions,
  variant = "dialog",
  widthClassName = "max-w-lg",
  children,
  className,
}: ModalProps) {
  const { t } = useLanguage()
  const titleId = useId()
  const modalId = useId()

  useEffect(() => {
    if (!open) return

    if (modalStack.length === 0) {
      savedBodyOverflow = document.body.style.overflow
      document.body.style.overflow = "hidden"
    }
    modalStack.push(modalId)

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && modalStack[modalStack.length - 1] === modalId) {
        e.stopPropagation()
        onClose()
      }
    }
    document.addEventListener("keydown", onKey)

    return () => {
      document.removeEventListener("keydown", onKey)
      const idx = modalStack.lastIndexOf(modalId)
      if (idx !== -1) modalStack.splice(idx, 1)
      if (modalStack.length === 0) {
        document.body.style.overflow = savedBodyOverflow ?? ""
        savedBodyOverflow = null
      }
    }
  }, [open, onClose, modalId])

  if (!open || typeof document === "undefined") return null

  return createPortal(
    <div
      className="fixed inset-0 z-[70] flex flex-col bg-black/65 backdrop-blur-sm"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        className={cn(
          "flex flex-col w-full bg-surface-elevated border border-separator-strong overflow-hidden",
          PANEL[variant],
          variant !== "fullscreen" && widthClassName,
          className
        )}
      >
        {variant === "sheet" && (
          <div className="md:hidden mx-auto mt-2 h-1 w-9 rounded-full bg-fill-primary shrink-0" aria-hidden="true" />
        )}
        {variant === "sheet" ? (
          <div className="flex items-center gap-2 px-4 md:px-5 py-3 shrink-0">
            {/* Mobile iOS 26 sheet header: circular × left, centered title, actions right */}
            <button
              type="button"
              onClick={onClose}
              aria-label={t("close")}
              className="md:hidden w-9 h-9 rounded-full liquid-glass-pill text-foreground inline-flex items-center justify-center shrink-0 cursor-pointer active:scale-95 transition-transform"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
            <h2
              id={titleId}
              className="flex-1 min-w-0 truncate font-display text-base md:text-lg font-bold text-center md:text-left"
            >
              {title}
            </h2>
            <div className="flex items-center gap-2 shrink-0 min-w-[36px] justify-end">
              {headerActions}
              <button
                type="button"
                onClick={onClose}
                aria-label={t("close")}
                className="hidden md:inline-flex p-1.5 rounded-full bg-fill-tertiary text-muted hover:text-foreground cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 px-5 py-3 shrink-0">
            <h2 id={titleId} className="flex-1 min-w-0 truncate font-display text-lg font-bold">
              {title}
            </h2>
            {headerActions}
            <button
              type="button"
              onClick={onClose}
              aria-label={t("close")}
              className="p-1.5 rounded-full bg-fill-tertiary text-muted hover:text-foreground cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}
        <div className="flex-1 min-h-0 overflow-y-auto">{children}</div>
      </div>
    </div>,
    document.body
  )
}
