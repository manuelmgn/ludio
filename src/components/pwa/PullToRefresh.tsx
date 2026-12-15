"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { RefreshCw } from "lucide-react"
import { usePwa } from "@/contexts/PwaContext"
import { useLanguage } from "@/contexts/LanguageContext"

const PULL_THRESHOLD = 72
const MAX_PULL = 110

/**
 * Touch pull-to-refresh gesture for standalone PWAs and mobile viewports where
 * `overscroll-behavior-y: none` disables the browser's native pull-to-refresh.
 */
export function PullToRefresh() {
  const router = useRouter()
  const { isOnline } = usePwa()
  const { t } = useLanguage()

  const [pullDistance, setPullDistance] = useState(0)
  const [isRefreshing, setIsRefreshing] = useState(false)

  const startYRef = useRef<number | null>(null)
  const startXRef = useRef<number | null>(null)
  const pullingRef = useRef(false)
  const pullDistanceRef = useRef(0)
  const isRefreshingRef = useRef(false)

  useEffect(() => {
    const onTouchStart = (e: TouchEvent) => {
      if (isRefreshingRef.current || e.touches.length !== 1) return
      if (window.scrollY > 2) return
      if (document.querySelector("dialog[open]")) return

      const target = e.target as HTMLElement | null
      if (
        target?.closest(
          "input, textarea, select, [contenteditable='true'], .scrollbar-hide"
        )
      ) {
        return
      }

      startYRef.current = e.touches[0].clientY
      startXRef.current = e.touches[0].clientX
      pullingRef.current = false
    }

    const onTouchMove = (e: TouchEvent) => {
      if (startYRef.current === null || startXRef.current === null) return
      if (isRefreshingRef.current || e.touches.length !== 1) return

      const dy = e.touches[0].clientY - startYRef.current
      const dx = Math.abs(e.touches[0].clientX - startXRef.current)

      if (!pullingRef.current) {
        if (dy <= 6 || dx > dy || window.scrollY > 2) {
          startYRef.current = null
          startXRef.current = null
          return
        }
        pullingRef.current = true
      }

      const damped = Math.min(MAX_PULL, Math.round(dy * 0.5))
      pullDistanceRef.current = damped
      setPullDistance(damped)
    }

    const onTouchEnd = () => {
      const distance = pullDistanceRef.current
      startYRef.current = null
      startXRef.current = null
      pullingRef.current = false
      pullDistanceRef.current = 0

      if (distance >= PULL_THRESHOLD && !isRefreshingRef.current) {
        isRefreshingRef.current = true
        setIsRefreshing(true)
        setPullDistance(52)
        if (isOnline) {
          router.refresh()
        } else {
          window.location.reload()
        }
        setTimeout(() => {
          isRefreshingRef.current = false
          setIsRefreshing(false)
          setPullDistance(0)
        }, 600)
      } else {
        setPullDistance(0)
      }
    }

    window.addEventListener("touchstart", onTouchStart, { passive: true })
    window.addEventListener("touchmove", onTouchMove, { passive: true })
    window.addEventListener("touchend", onTouchEnd, { passive: true })
    window.addEventListener("touchcancel", onTouchEnd, { passive: true })

    return () => {
      window.removeEventListener("touchstart", onTouchStart)
      window.removeEventListener("touchmove", onTouchMove)
      window.removeEventListener("touchend", onTouchEnd)
      window.removeEventListener("touchcancel", onTouchEnd)
    }
  }, [isOnline, router])

  if (pullDistance <= 8 && !isRefreshing) return null

  const ready = pullDistance >= PULL_THRESHOLD || isRefreshing
  const progress = Math.min(1, pullDistance / PULL_THRESHOLD)

  return (
    <div
      aria-hidden={!isRefreshing}
      className="md:hidden fixed inset-x-0 top-[calc(0.5rem+env(safe-area-inset-top,0px))] z-[65] flex justify-center pointer-events-none"
      style={{
        transform: `translate3d(0, ${Math.min(40, pullDistance * 0.45)}px, 0)`,
        opacity: Math.min(1, progress * 1.15),
      }}
    >
      <div className="liquid-glass-pill inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-sans text-foreground">
        <RefreshCw
          className={`w-3.5 h-3.5 text-primary-text ${isRefreshing ? "animate-spin" : ""}`}
          style={!isRefreshing ? { transform: `rotate(${Math.round(progress * 240)}deg)` } : undefined}
        />
        <span>{isRefreshing ? t("pwa_refreshing") : ready ? t("pwa_release_to_refresh") : t("pwa_pull_to_refresh")}</span>
      </div>
    </div>
  )
}
