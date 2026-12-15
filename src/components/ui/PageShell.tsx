import React from "react"
import { GlassPanel, cn } from "./GlassPanel"

interface PageContainerProps {
  children: React.ReactNode
  className?: string
  innerClassName?: string
}

/**
 * Standard full-width page wrapper aligned directly with the max-w-6xl Navbar container.
 */
export function PageContainer({
  children,
  className,
  innerClassName,
}: PageContainerProps) {
  return (
    <div className={cn("flex flex-1 flex-col items-center px-3 sm:px-6 py-6 sm:py-8", className)}>
      <div className={cn("w-full max-w-6xl flex flex-col gap-6", innerClassName)}>
        {children}
      </div>
    </div>
  )
}

interface EmptyStateProps {
  icon: React.ReactNode
  title: string
  description?: string
  action?: React.ReactNode
  className?: string
}

/**
 * Consistent empty state card used across Library, Dashboard, Home, Search, Journal and Canvas.
 */
export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <GlassPanel
      className={cn(
        "p-10 sm:p-12 text-center flex flex-col items-center justify-center gap-3",
        className
      )}
    >
      <span className="w-12 h-12 rounded-2xl bg-primary/15 border border-primary/30 flex items-center justify-center text-primary-hover mb-1">
        {icon}
      </span>
      <p className="text-zinc-100 font-display font-medium text-base">{title}</p>
      {description && (
        <p className="text-zinc-400 text-xs sm:text-sm font-sans max-w-md leading-relaxed">
          {description}
        </p>
      )}
      {action && <div className="mt-2">{action}</div>}
    </GlassPanel>
  )
}
