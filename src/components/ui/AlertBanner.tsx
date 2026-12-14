import React from "react"
import { AlertCircle, CheckCircle2, Info } from "lucide-react"
import { cn } from "./GlassPanel"

export type AlertTone = "error" | "success" | "warning" | "info"

interface AlertBannerProps {
  tone: AlertTone
  children: React.ReactNode
  className?: string
}

const TONE_STYLES: Record<
  AlertTone,
  {
    container: string
    iconClass: string
    Icon: typeof AlertCircle
    role: "alert" | "status"
  }
> = {
  error: {
    container: "bg-rose-500/10 text-rose-200 border-rose-500/30",
    iconClass: "text-rose-400",
    Icon: AlertCircle,
    role: "alert",
  },
  success: {
    container: "bg-emerald-500/10 text-emerald-300 border-emerald-500/30",
    iconClass: "text-emerald-400",
    Icon: CheckCircle2,
    role: "status",
  },
  warning: {
    container: "bg-amber-500/10 text-amber-200 border-amber-500/30",
    iconClass: "text-amber-400",
    Icon: Info,
    role: "status",
  },
  info: {
    container: "bg-primary/10 text-purple-200 border-primary/30",
    iconClass: "text-primary-hover",
    Icon: Info,
    role: "status",
  },
}

/**
 * Accessible inline alert/status banner with consistent iconography and ARIA roles.
 */
export function AlertBanner({ tone, children, className }: AlertBannerProps) {
  const { container, iconClass, Icon, role } = TONE_STYLES[tone]

  return (
    <div
      role={role}
      className={cn(
        "p-3 border rounded-xl text-xs font-sans flex items-center gap-2",
        container,
        className
      )}
    >
      <Icon className={cn("w-4 h-4 shrink-0", iconClass)} aria-hidden="true" />
      <span>{children}</span>
    </div>
  )
}
