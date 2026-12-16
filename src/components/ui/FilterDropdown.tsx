"use client"

import React, { useEffect, useId, useRef, useState } from "react"
import { Check, ChevronDown } from "lucide-react"
import { cn } from "./GlassPanel"

export interface FilterOption<T extends string = string> {
  value: T
  label: string
  /** Tailwind bg class for a small status dot (e.g. LIBRARY_STATUS_META[x].dot). */
  dot?: string
  /** Indent as a sub-option (Casual / Infinito). */
  sub?: boolean
}

interface FilterDropdownProps<T extends string> {
  label: string
  value: T
  options: FilterOption<T>[]
  onChange: (value: T) => void
  /** Value that means "no filter"; the trigger then shows just `label`. */
  allValue?: T
  icon?: React.ReactNode
  className?: string
}

/** Compact, auto-width dropdown used by every filter toolbar (Biblioteca, Búsqueda). No OS emojis. */
export function FilterDropdown<T extends string>({
  label,
  value,
  options,
  onChange,
  allValue,
  icon,
  className,
}: FilterDropdownProps<T>) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const listId = useId()
  const selected = options.find((o) => o.value === value)
  const isActive = allValue !== undefined && value !== allValue

  useEffect(() => {
    if (!open) return
    const onPointer = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false)
    document.addEventListener("pointerdown", onPointer)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("pointerdown", onPointer)
      document.removeEventListener("keydown", onKey)
    }
  }, [open])

  return (
    <div ref={ref} className={cn("relative", className)}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-[10px] px-3 min-h-[36px] text-[13px] font-semibold cursor-pointer transition-colors whitespace-nowrap",
          isActive
            ? "bg-primary-tint text-primary-text"
            : "bg-fill-tertiary text-foreground hover:bg-fill-secondary"
        )}
      >
        {icon}
        {selected?.dot && isActive && (
          <span className={cn("w-1.5 h-1.5 rounded-full", selected.dot)} aria-hidden="true" />
        )}
        <span>{isActive && selected ? selected.label : label}</span>
        <ChevronDown
          className={cn(
            "w-3.5 h-3.5 opacity-70 transition-transform duration-200 ease-[var(--ease-fluid)]",
            open && "rotate-180"
          )}
          aria-hidden="true"
        />
      </button>
      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label={label}
          className="popover-enter origin-top-left absolute left-0 top-[calc(100%+6px)] z-40 min-w-[11rem] max-h-72 overflow-y-auto rounded-xl bg-surface-elevated border border-separator-strong p-1 shadow-xl shadow-black/40"
        >
          {options.map((opt) => (
            <li key={opt.value} role="option" aria-selected={opt.value === value}>
              <button
                type="button"
                onClick={() => {
                  onChange(opt.value)
                  setOpen(false)
                }}
                className={cn(
                  "flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-[13px] text-left cursor-pointer hover:bg-fill-tertiary",
                  opt.sub && "pl-6 text-muted",
                  opt.value === value && "text-foreground font-semibold"
                )}
              >
                {opt.dot && <span className={cn("w-2 h-2 rounded-full shrink-0", opt.dot)} aria-hidden="true" />}
                <span className="flex-1">{opt.label}</span>
                {opt.value === value && <Check className="w-3.5 h-3.5 text-primary-text" aria-hidden="true" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
