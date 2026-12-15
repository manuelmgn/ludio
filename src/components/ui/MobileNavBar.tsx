"use client"

import React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ChevronLeft } from "lucide-react"
import { cn } from "@/components/ui/GlassPanel"

const CIRCLE_BTN_BASE =
  "inline-flex items-center justify-center h-9 w-9 rounded-full bg-surface border border-separator text-foreground hover:bg-surface-elevated transition-transform duration-150 active:scale-95 cursor-pointer shrink-0"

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

/** Clean circular iOS-style mobile navigation/action button (Back ‹, ···, +). */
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
      ? "bg-primary border-transparent text-white hover:bg-primary-hover"
      : variant === "fav-active"
      ? "bg-danger/20 border-danger/40 text-[#ff7d75]"
      : ""

  const classes = cn(CIRCLE_BTN_BASE, tone, disabled && "opacity-45 pointer-events-none", className)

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

interface MobileBackButtonProps {
  fallbackHref?: string
  ariaLabel?: string
  className?: string
}

/**
 * Inline mobile Back button (`‹`) for standalone iOS PWA where Safari's toolbar is absent.
 * Uses browser history when available, falling back to `fallbackHref`.
 */
export function MobileBackButton({
  fallbackHref = "/",
  ariaLabel = "Volver",
  className,
}: MobileBackButtonProps) {
  const router = useRouter()

  const handleBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back()
    } else {
      router.push(fallbackHref)
    }
  }

  return (
    <IosGlassButton
      onClick={handleBack}
      ariaLabel={ariaLabel}
      className={cn("md:hidden", className)}
    >
      <ChevronLeft className="w-5 h-5 -ml-0.5" aria-hidden="true" />
    </IosGlassButton>
  )
}
