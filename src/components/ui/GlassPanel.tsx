import React from "react"
import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export interface GlassPanelProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode
  variant?: "default" | "elevated" | "accent" | "subtle" | "card"
  interactive?: boolean
}

const VARIANTS = {
  default: "bg-surface border-separator",
  card: "bg-surface border-separator",
  elevated: "bg-surface-elevated border-separator-strong",
  subtle: "bg-fill-tertiary border-transparent",
  accent: "bg-primary-tint border-primary-border",
} as const

/** Calm iOS surface (name kept for API stability): solid fill + hairline, no blur or glow. */
export function GlassPanel({
  children,
  className,
  variant = "default",
  interactive = false,
  ...props
}: GlassPanelProps) {
  return (
    <div
      className={cn(
        "rounded-2xl border p-6",
        VARIANTS[variant],
        interactive &&
          "transition-colors duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-separator-strong hover:bg-surface-elevated",
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
}
