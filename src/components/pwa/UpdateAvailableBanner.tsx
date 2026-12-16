"use client"

import { RefreshCw, X } from "lucide-react"
import { usePwa } from "@/contexts/PwaContext"
import { useLanguage } from "@/contexts/LanguageContext"

/** Non-intrusive banner prompting the user to reload when a new Service Worker is waiting. */
export function UpdateAvailableBanner() {
  const { hasUpdate, applyUpdate, dismissUpdate } = usePwa()
  const { t } = useLanguage()

  if (!hasUpdate) return null

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-0 bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] md:bottom-5 md:left-auto md:right-5 z-[60] flex justify-center md:justify-end px-3 md:px-0 pointer-events-none"
    >
      <div className="toast-enter pointer-events-auto liquid-glass-pill inline-flex items-center gap-2.5 rounded-2xl px-3.5 py-2 text-xs font-sans text-foreground max-w-sm">
        <span className="leading-snug">{t("pwa_update_available")}</span>
        <button
          type="button"
          onClick={applyUpdate}
          className="inline-flex items-center gap-1.5 rounded-xl bg-primary hover:bg-primary-hover px-2.5 py-1.5 text-xs font-semibold text-white transition-colors shrink-0 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t("pwa_update_btn")}</span>
        </button>
        <button
          type="button"
          onClick={dismissUpdate}
          aria-label={t("pwa_update_dismiss")}
          className="p-1 rounded-lg text-muted hover:text-foreground hover:bg-white/[0.08] transition-colors shrink-0 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
