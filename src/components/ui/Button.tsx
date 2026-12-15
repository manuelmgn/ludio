import React from "react"
import { cn } from "./GlassPanel"

export type ButtonVariant = "primary" | "tinted" | "secondary" | "glass" | "ghost" | "danger"
export type ButtonSize = "sm" | "md" | "lg"

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
}

const baseStyles =
  "inline-flex items-center justify-center gap-2 rounded-xl font-sans font-semibold transition-[transform,background-color,border-color,color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97] disabled:bg-fill-tertiary disabled:text-label-tertiary disabled:border-transparent disabled:pointer-events-none cursor-pointer"

const sizes: Record<ButtonSize, string> = {
  sm: "min-h-[38px] sm:min-h-0 px-3.5 py-2 text-xs",
  md: "min-h-[44px] sm:min-h-0 px-4 py-2.5 text-sm",
  lg: "min-h-[44px] sm:min-h-0 px-6 py-3 text-sm",
}

const variants: Record<ButtonVariant, string> = {
  primary: "bg-primary text-white border border-transparent hover:bg-primary-hover",
  tinted:
    "bg-primary-tint text-primary-text border border-transparent hover:bg-primary/30",
  secondary:
    "bg-fill-secondary text-foreground border border-transparent hover:bg-fill",
  glass:
    "bg-fill-tertiary text-foreground border border-separator hover:bg-fill-secondary",
  ghost: "bg-transparent text-muted hover:text-foreground hover:bg-fill-tertiary",
  danger:
    "bg-danger/15 text-[#ff7d75] border border-transparent hover:bg-danger/25",
}

export function buttonVariants({
  variant = "primary",
  size = "md",
  className,
}: {
  variant?: ButtonVariant
  size?: ButtonSize
  className?: string
} = {}) {
  return cn(baseStyles, sizes[size], variants[variant], className)
}

export function Button({
  children,
  className,
  variant = "primary",
  size = "md",
  ...props
}: ButtonProps) {
  return (
    <button
      className={buttonVariants({ variant, size, className })}
      {...props}
    >
      {children}
    </button>
  )
}
