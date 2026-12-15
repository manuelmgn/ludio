"use client"

import { usePathname } from "next/navigation"
import { WifiOff } from "lucide-react"
import { usePwa } from "@/contexts/PwaContext"
import { useLanguage } from "@/contexts/LanguageContext"

/** Discreet connectivity pill shown only while offline (PWA install lives in Settings). */
export function OfflineStatusPill() {
  const pathname = usePathname()
  const { t } = useLanguage()
  const { isOnline } = usePwa()

  if (isOnline || pathname === "/offline") return null

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-0 top-[calc(0.75rem+env(safe-area-inset-top,0px))] z-[60] flex justify-center px-3 pointer-events-none"
    >
      <div className="pointer-events-auto inline-flex items-center gap-2 rounded-full bg-[#ff9f0a]/15 border border-[#ff9f0a]/35 px-3.5 py-1.5 text-xs font-sans text-[#ffbe4d] backdrop-blur-xl">
        <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{t("pwa_offline_banner")}</span>
      </div>
    </div>
  )
}
