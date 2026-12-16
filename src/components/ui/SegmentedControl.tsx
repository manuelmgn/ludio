"use client"

import React from "react"
import { cn } from "./GlassPanel"

interface SegmentedOption<T extends string> {
  value: T
  label: React.ReactNode
  ariaLabel?: string
}

interface SegmentedControlProps<T extends string> {
  value: T
  onChange: (value: T) => void
  options: SegmentedOption<T>[]
  ariaLabel: string
  size?: "sm" | "md"
  fullWidth?: boolean
  className?: string
}

/** iOS segmented control (period filter, Diario/Detalles, Escribir/Lectura, Póster/Lista...). */
export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  ariaLabel,
  size = "md",
  fullWidth = false,
  className,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        "inline-flex items-center gap-0.5 rounded-[10px] bg-fill-tertiary p-0.5",
        fullWidth && "flex w-full",
        className
      )}
    >
      {options.map((opt) => {
        const active = opt.value === value
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            aria-label={opt.ariaLabel}
            onClick={() => onChange(opt.value)}
            className={cn(
              "inline-flex items-center justify-center gap-1.5 rounded-[8px] font-semibold transition-colors cursor-pointer",
              size === "sm" ? "px-2.5 py-1 text-xs" : "px-3.5 py-1.5 text-[13px] min-h-[32px]",
              fullWidth && "flex-1 min-w-0",
              active ? "bg-surface-highest text-foreground" : "text-muted hover:text-foreground"
            )}
          >
            {opt.label}
          </button>
        )
      })}
    </div>
  )
}
