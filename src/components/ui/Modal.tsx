"use client"

import React, { useId } from "react"
import { X } from "lucide-react"
import { useLanguage } from "@/contexts/LanguageContext"
import { useModalDialog } from "@/hooks/useModalDialog"
import { cn } from "./GlassPanel"

type ModalVariant = "dialog" | "sheet" | "fullscreen"

interface ModalProps {
  open: boolean
  onClose: () => void
  title?: React.ReactNode
  /** Extra header actions rendered before the close button. */
  headerActions?: React.ReactNode
  /**
   * dialog: centered card with viewport gutters.
   * sheet: centered card on desktop, iOS bottom sheet with safe-area padding on mobile.
   * fullscreen: covers the viewport with safe-area insets (writer / expanded entry).
   */
  variant?: ModalVariant
  /** Tailwind max-width class for dialog/sheet on desktop. */
  widthClassName?: string
  children: React.ReactNode
  className?: string
}

const PANEL: Record<ModalVariant, string> = {
  dialog:
    "m-auto w-[calc(100%-2rem)] rounded-2xl max-h-[min(88dvh,calc(100dvh-2rem-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px)))] shadow-2xl shadow-black/60",
  sheet:
    "mt-auto mb-0 mx-auto md:m-auto w-full md:w-[calc(100%-3rem)] rounded-t-3xl md:rounded-2xl border-b-0 md:border-b max-h-[calc(92dvh-env(safe-area-inset-top,0px))] md:max-h-[88dvh] pb-[env(safe-area-inset-bottom,0px)] md:pb-0 shadow-2xl shadow-black/60",
  fullscreen:
    "m-0 inset-0 w-dvw h-dvh max-w-none max-h-none rounded-none border-0 pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)]",
}

/** Single accessible native `<dialog>` modal primitive: top layer, stacked Esc, light-dismiss, safe areas. */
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
  const lightDismiss = variant !== "fullscreen"
  const { dialogRef, rendered, requestClose } = useModalDialog({
    open,
    onClose,
    lightDismiss,
  })

  if (!rendered) return null

  return (
    <dialog
      ref={dialogRef}
      data-variant={variant}
      aria-labelledby={title ? titleId : undefined}
      {...({ closedby: lightDismiss ? "any" : "closerequest" } as Record<string, string>)}
      className={cn(
        "dex-modal open:flex flex-col p-0 text-foreground bg-surface-elevated border border-separator-strong overflow-hidden",
        PANEL[variant],
        variant !== "fullscreen" && widthClassName,
        className
      )}
    >
      {variant === "sheet" && (
        <div
          className="md:hidden mx-auto mt-2 h-1 w-9 rounded-full bg-fill-primary shrink-0"
          aria-hidden="true"
        />
      )}
      {variant === "sheet" ? (
        <div className="flex items-center gap-2 px-4 md:px-5 py-3 shrink-0">
          {/* Mobile iOS 26 sheet header: circular × left, centered title, actions right */}
          <button
            type="button"
            onClick={requestClose}
            aria-label={t("close")}
            className="md:hidden w-9 h-9 rounded-full bg-fill-tertiary text-foreground inline-flex items-center justify-center shrink-0 cursor-pointer active:scale-95 transition-transform"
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
              onClick={requestClose}
              aria-label={t("close")}
              className="hidden md:inline-flex p-1.5 rounded-full bg-fill-tertiary text-muted hover:text-foreground cursor-pointer transition-colors"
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
            onClick={requestClose}
            aria-label={t("close")}
            className="p-1.5 rounded-full bg-fill-tertiary text-muted hover:text-foreground cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">{children}</div>
    </dialog>
  )
}
