import React from "react"
import { cn } from "./GlassPanel"

interface SectionHeaderProps {
  children: React.ReactNode
  /** Optional right-aligned action (e.g. a "Ver todos ›" link or a small button). */
  action?: React.ReactNode
  as?: "h2" | "h3"
  className?: string
}

/** Quiet uppercase label that sits outside/above a card. Used by every section in the app. */
export function SectionHeader({ children, action, as: Tag = "h2", className }: SectionHeaderProps) {
  return (
    <div className={cn("flex items-center justify-between gap-3 mb-2.5 px-1", className)}>
      <Tag className="font-status text-[11px] font-medium uppercase tracking-[0.08em] text-muted/80">
        {children}
      </Tag>
      {action}
    </div>
  )
}
