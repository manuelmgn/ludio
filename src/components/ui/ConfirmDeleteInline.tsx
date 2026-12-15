"use client"

import { useState } from "react"
import { Trash2 } from "lucide-react"
import { useLanguage } from "@/contexts/LanguageContext"
import { cn } from "./GlassPanel"

interface ConfirmDeleteInlineProps {
  onConfirm: () => void
  disabled?: boolean
  /** Accessible name of the trash button. */
  label?: string
  /** Show the label next to the trash icon (e.g. "Eliminar partida"). */
  showLabel?: boolean
  className?: string
}

/** Two-step inline delete: trash icon → "Eliminar? Si / Non". Replaces window.confirm everywhere. */
export function ConfirmDeleteInline({
  onConfirm,
  disabled,
  label,
  showLabel = false,
  className,
}: ConfirmDeleteInlineProps) {
  const { t } = useLanguage()
  const [confirming, setConfirming] = useState(false)
  const name = label ?? t("delete")

  if (!confirming) {
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={() => setConfirming(true)}
        aria-label={name}
        title={name}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-lg p-1.5 text-label-tertiary hover:text-danger hover:bg-danger/10 transition-colors cursor-pointer disabled:opacity-40",
          showLabel && "px-2.5 text-sm font-semibold text-danger",
          className
        )}
      >
        <Trash2 className="w-4 h-4" aria-hidden="true" />
        {showLabel && <span>{name}</span>}
      </button>
    )
  }

  return (
    <span role="group" aria-label={name} className={cn("inline-flex items-center gap-1.5 text-xs", className)}>
      <span className="text-danger font-semibold">{t("confirm_delete_question")}</span>
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          setConfirming(false)
          onConfirm()
        }}
        className="rounded-md bg-danger/15 px-2 py-1 font-semibold text-[#ff7d75] hover:bg-danger/25 cursor-pointer"
      >
        {t("confirm_yes")}
      </button>
      <button
        type="button"
        onClick={() => setConfirming(false)}
        className="rounded-md bg-fill-tertiary px-2 py-1 font-semibold text-muted hover:text-foreground cursor-pointer"
      >
        {t("confirm_no")}
      </button>
    </span>
  )
}
