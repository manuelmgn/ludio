"use client"

import { useEffect } from "react"
import Link from "next/link"
import { AlertTriangle, RotateCcw, Home } from "lucide-react"
import { GlassPanel } from "@/components/ui/GlassPanel"
import { Button, buttonVariants } from "@/components/ui/Button"
import { useLanguage } from "@/contexts/LanguageContext"

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const { t } = useLanguage()

  useEffect(() => {
    console.error("Global error caught:", error)
  }, [error])

  return (
    <div className="flex flex-1 flex-col items-center justify-center p-4">
      <GlassPanel
        variant="elevated"
        className="max-w-md w-full p-8 flex flex-col items-center text-center gap-4 border-rose-500/25"
      >
        <span className="w-14 h-14 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400">
          <AlertTriangle className="w-7 h-7" aria-hidden="true" />
        </span>
        <h1 className="text-2xl font-display font-bold text-white tracking-tight">
          {t("error_title")}
        </h1>
        <p className="text-sm font-sans text-zinc-300 leading-relaxed">
          {t("error_description")}
        </p>
        {error.digest && (
          <p className="text-[11px] font-mono text-zinc-400 bg-white/[0.04] px-3 py-1.5 rounded-lg border border-white/10">
            ID: {error.digest}
          </p>
        )}
        <div className="flex items-center gap-3 mt-3">
          <Button onClick={() => reset()} variant="primary">
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>{t("error_retry")}</span>
          </Button>
          <Link
            href="/"
            className={buttonVariants({ variant: "glass", size: "md" })}
          >
            <Home className="w-4 h-4" aria-hidden="true" />
            <span>{t("error_go_home")}</span>
          </Link>
        </div>
      </GlassPanel>
    </div>
  )
}
