"use client"

import React from "react"
import Link from "next/link"
import { cn } from "@/components/ui/GlassPanel"

const GLASS_BTN_BASE =
  "inline-flex items-center justify-center h-[38px] min-w-[38px] rounded-full liquid-glass-pill text-foreground transition-transform duration-150 active:scale-95 cursor-pointer"

interface IosGlassButtonProps {
  children: React.ReactNode
  ariaLabel: string
  href?: string
  transitionTypes?: string[]
  onClick?: (e: React.MouseEvent) => void
  disabled?: boolean
  variant?: "default" | "accent" | "fav-active"
  className?: string
}

/** Native iOS 26 circular Liquid Glass navigation button (Back ‹, ···, +, ×, ✓). */
export function IosGlassButton({
  children,
  ariaLabel,
  href,
  transitionTypes,
  onClick,
  disabled,
  variant = "default",
  className,
}: IosGlassButtonProps) {
  const tone =
    variant === "accent"
      ? "!bg-primary !border-white/20 text-white"
      : variant === "fav-active"
      ? "!bg-danger/22 !border-danger/40 text-[#ff7d75]"
      : ""

  const classes = cn(
    GLASS_BTN_BASE,
    "w-[38px]",
    tone,
    disabled && "opacity-45 pointer-events-none",
    className
  )

  if (href) {
    return (
      <Link
        href={href}
        transitionTypes={transitionTypes}
        aria-label={ariaLabel}
        title={ariaLabel}
        className={classes}
      >
        {children}
      </Link>
    )
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      title={ariaLabel}
      className={classes}
    >
      {children}
    </button>
  )
}
