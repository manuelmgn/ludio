"use client"

import React, { useEffect, useState } from "react"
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

/** Native iOS 26 circular Liquid Glass navigation button (Back ‹, +, ×, ✓, etc.). */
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

  const classes = cn(GLASS_BTN_BASE, "w-[38px]", tone, disabled && "opacity-45 pointer-events-none", className)

  if (href) {
    return (
      <Link href={href} transitionTypes={transitionTypes} aria-label={ariaLabel} title={ariaLabel} className={classes}>
        {children}
      </Link>
    )
  }

  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-label={ariaLabel} title={ariaLabel} className={classes}>
      {children}
    </button>
  )
}

/** Grouped Liquid Glass capsule for two adjacent iOS 26 top-bar actions (e.g. ♡ | ··· or Filter | +). */
export function IosGlassGroup({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "inline-flex items-center h-[38px] rounded-full liquid-glass-pill overflow-hidden divide-x divide-separator",
        className
      )}
    >
      {children}
    </div>
  )
}

interface MobileNavBarProps {
  left?: React.ReactNode
  title?: React.ReactNode
  right?: React.ReactNode
  alwaysShowTitle?: boolean
}

/**
 * Sticky iOS 26 mobile top navigation bar (`md:hidden`).
 * Stays transparent at the top of the page; on scroll (> 20px) blurs with a hairline
 * and fades in the centered inline title (Large Title -> Inline Title collapse).
 */
export function MobileNavBar({
  left,
  title,
  right,
  alwaysShowTitle = false,
}: MobileNavBarProps) {
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20)
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  return (
    <>
      <div
        style={{ viewTransitionName: "site-mobile-nav" }}
        className={cn(
          "md:hidden fixed top-0 inset-x-0 z-40 pt-[env(safe-area-inset-top,0px)] transition-[background-color,border-color,backdrop-filter] duration-200 border-b",
          scrolled
            ? "bg-background/75 backdrop-blur-2xl backdrop-saturate-[180%] border-separator"
            : "bg-transparent border-transparent"
        )}
      >
        <div className="relative flex items-center justify-between h-[52px] px-3.5">
          <div className="flex items-center gap-2 z-10 min-w-[38px]">{left}</div>
          {title && (
            <span
              className={cn(
                "pointer-events-none absolute left-1/2 -translate-x-1/2 max-w-[52%] truncate font-display text-[16px] font-bold text-foreground transition-opacity duration-200",
                scrolled || alwaysShowTitle ? "opacity-100" : "opacity-0"
              )}
            >
              {title}
            </span>
          )}
          <div className="flex items-center gap-2 z-10 min-w-[38px] justify-end">{right}</div>
        </div>
      </div>
      {/* Spacer so page content sits cleanly below the fixed mobile nav bar */}
      <div aria-hidden="true" className="md:hidden h-[46px] shrink-0" />
    </>
  )
}
