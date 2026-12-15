"use client"

import { LIBRARY_STATUS_META, type LibraryStatusKey } from "@/lib/game-utils"
import { useLanguage } from "@/contexts/LanguageContext"
import { cn } from "./GlassPanel"

interface StatusBadgeProps {
  status: LibraryStatusKey
  label?: string
  size?: "xs" | "sm" | "md"
  className?: string
}

const SIZES = {
  xs: "px-1.5 py-0.5 text-[10px] gap-1",
  sm: "px-2 py-0.5 text-[11px] gap-1.5",
  md: "px-2.5 py-1 text-xs gap-1.5",
} as const

/** Status pill driven entirely by LIBRARY_STATUS_META (the single source of truth for status colors). */
export function StatusBadge({ status, label, size = "sm", className }: StatusBadgeProps) {
  const { t } = useLanguage()
  const meta = LIBRARY_STATUS_META[status]
  if (!meta) return null

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md font-status font-semibold border whitespace-nowrap",
        SIZES[size],
        meta.pill,
        className
      )}
    >
      <span className={cn("w-1.5 h-1.5 rounded-full shrink-0", meta.dot)} aria-hidden="true" />
      <span>{label || t(meta.i18nKey)}</span>
    </span>
  )
}
