"use client"

import { PlusSquare, Share } from "lucide-react"
import { useLanguage } from "@/contexts/LanguageContext"
import type { InstallOutcome } from "@/contexts/PwaContext"

export function getInstallOutcomeMessageKey(outcome: InstallOutcome): string | null {
  if (outcome === "installed") return "pwa_install_success"
  if (outcome === "dismissed") return "pwa_install_canceled"
  if (outcome === "error") return "pwa_install_error"
  return null
}

/**
 * Shared Safari iOS "Add to Home Screen" instruction block used in both
 * `PwaInstallBanner` and `SettingsClient`.
 */
export function IosInstallSteps() {
  const { t } = useLanguage()

  return (
    <div className="rounded-xl bg-white/[0.04] border border-white/[0.08] p-3 text-xs text-zinc-200 font-sans leading-relaxed flex flex-col gap-1.5">
      <div className="flex items-center gap-2">
        <Share className="w-4 h-4 text-primary-hover shrink-0" aria-hidden="true" />
        <span>{t("pwa_ios_step_1")}</span>
      </div>
      <div className="flex items-center gap-2">
        <PlusSquare className="w-4 h-4 text-primary-hover shrink-0" aria-hidden="true" />
        <span>{t("pwa_ios_step_2")}</span>
      </div>
    </div>
  )
}
