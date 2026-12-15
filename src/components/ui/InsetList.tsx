"use client"

import React, { useId, useState } from "react"
import Link from "next/link"
import { ChevronDown, ChevronRight } from "lucide-react"
import { cn } from "./GlassPanel"

/** iOS "Inset Grouped List" container. Rows are separated by hairlines. */
export function InsetList({
  children,
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-2xl bg-surface border border-separator overflow-hidden divide-y divide-separator",
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
}

interface InsetRowProps {
  label?: React.ReactNode
  value?: React.ReactNode
  icon?: React.ReactNode
  /** Makes the whole row clickable and shows a trailing chevron. */
  onClick?: () => void
  /** Renders the row as a Next.js Link with a trailing chevron. */
  href?: string
  transitionTypes?: string[]
  children?: React.ReactNode
  className?: string
}

/** Label/value row; becomes a button/link with a chevron when `onClick` or `href` is provided. */
export function InsetRow({
  label,
  value,
  icon,
  onClick,
  href,
  transitionTypes,
  children,
  className,
}: InsetRowProps) {
  const interactive = Boolean(onClick || href)
  const content = (
    <>
      {icon && <span className="shrink-0 text-muted">{icon}</span>}
      {label && <span className="text-sm text-muted shrink-0">{label}</span>}
      <span className="flex-1 min-w-0 text-sm text-foreground text-right">{value ?? children}</span>
      {interactive && <ChevronRight className="w-4 h-4 text-label-tertiary shrink-0" aria-hidden="true" />}
    </>
  )
  const base = "flex items-center gap-3 px-4 py-3 min-h-[44px] w-full text-left"
  if (href) {
    return (
      <Link
        href={href}
        transitionTypes={transitionTypes}
        className={cn(base, "cursor-pointer hover:bg-fill-tertiary transition-colors", className)}
      >
        {content}
      </Link>
    )
  }
  return onClick ? (
    <button
      type="button"
      onClick={onClick}
      className={cn(base, "cursor-pointer hover:bg-fill-tertiary transition-colors", className)}
    >
      {content}
    </button>
  ) : (
    <div className={cn(base, className)}>{content}</div>
  )
}

interface InsetExpandableRowProps {
  title: React.ReactNode
  summary?: React.ReactNode
  icon?: React.ReactNode
  defaultOpen?: boolean
  children: React.ReactNode
}

/** Row that expands inline to reveal its content (Settings sections). */
export function InsetExpandableRow({
  title,
  summary,
  icon,
  defaultOpen = false,
  children,
}: InsetExpandableRowProps) {
  const [open, setOpen] = useState(defaultOpen)
  const panelId = useId()

  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-3 px-4 py-3 min-h-[48px] w-full text-left cursor-pointer hover:bg-fill-tertiary transition-colors"
      >
        {icon && <span className="shrink-0 text-muted">{icon}</span>}
        <span className="text-sm font-medium text-foreground flex-1 min-w-0">{title}</span>
        {summary && <span className="text-xs text-muted truncate max-w-[45%]">{summary}</span>}
        <ChevronDown
          className={cn("w-4 h-4 text-label-tertiary shrink-0 transition-transform", open && "rotate-180")}
          aria-hidden="true"
        />
      </button>
      {open && (
        <div id={panelId} className="px-4 pb-4 pt-1">
          {children}
        </div>
      )}
    </div>
  )
}
