"use client"

import { useEffect, useState } from "react"
import { usePathname } from "next/navigation"
import { Wifi, WifiOff } from "lucide-react"
import { usePwa } from "@/contexts/PwaContext"
import { useLanguage } from "@/contexts/LanguageContext"

/** Discreet connectivity pill shown while offline and briefly when connection is restored. */
export function OfflineStatusPill() {
  const pathname = usePathname()
  const { t } = useLanguage()
  const { isOnline } = usePwa()
  const [showRestored, setShowRestored] = useState(false)

  useEffect(() => {
    let hideTimer: ReturnType<typeof setTimeout> | undefined

    const handleOffline = () => {
      if (hideTimer) clearTimeout(hideTimer)
      setShowRestored(false)
    }

    const handleOnline = () => {
      setShowRestored(true)
      if (hideTimer) clearTimeout(hideTimer)
      hideTimer = setTimeout(() => setShowRestored(false), 3000)
    }

    window.addEventListener("offline", handleOffline)
    window.addEventListener("online", handleOnline)

    return () => {
      if (hideTimer) clearTimeout(hideTimer)
      window.removeEventListener("offline", handleOffline)
      window.removeEventListener("online", handleOnline)
    }
  }, [])

  if (pathname === "/offline") return null
  if (isOnline && !showRestored) return null

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-0 top-[calc(0.75rem+env(safe-area-inset-top,0px))] z-[60] flex justify-center px-3 pointer-events-none"
    >
      {!isOnline ? (
        <div className="toast-enter pointer-events-auto inline-flex items-center gap-2 rounded-full bg-[#ff9f0a]/15 border border-[#ff9f0a]/35 px-3.5 py-1.5 text-xs font-sans text-[#ffbe4d] backdrop-blur-xl">
          <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{t("pwa_offline_banner")}</span>
        </div>
      ) : (
        <div className="toast-enter pointer-events-auto inline-flex items-center gap-2 rounded-full bg-[#30d158]/15 border border-[#30d158]/35 px-3.5 py-1.5 text-xs font-sans text-[#6ce58b] backdrop-blur-xl">
          <Wifi className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{t("pwa_online_restored")}</span>
        </div>
      )}
    </div>
  )
}
