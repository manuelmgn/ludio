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
    container: "bg-danger/12 text-[#ff9a93] border-danger/30",
    iconClass: "text-danger",
    Icon: AlertCircle,
    role: "alert",
  },
  success: {
    container: "bg-[#30d158]/12 text-[#6ce58b] border-[#30d158]/30",
    iconClass: "text-[#30d158]",
    Icon: CheckCircle2,
    role: "status",
  },
  warning: {
    container: "bg-[#ff9f0a]/12 text-[#ffbe4d] border-[#ff9f0a]/30",
    iconClass: "text-[#ff9f0a]",
    Icon: Info,
    role: "status",
  },
  info: {
    container: "bg-primary-tint text-primary-text border-primary-border",
    iconClass: "text-primary-text",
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
