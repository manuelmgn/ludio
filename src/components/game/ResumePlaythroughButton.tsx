"use client"

import { useTransition } from "react"
import { useRouter } from "next/navigation"
import { Loader2, Play } from "lucide-react"
import { resumePlaythrough } from "@/lib/actions/library"
import { useLanguage } from "@/contexts/LanguageContext"

interface ResumePlaythroughButtonProps {
  playthroughId: string
  gameTitle: string
}

/** Circular play button to resume an ON_HOLD playthrough directly from Home. */
export function ResumePlaythroughButton({
  playthroughId,
  gameTitle,
}: ResumePlaythroughButtonProps) {
  const router = useRouter()
  const { t } = useLanguage()
  const [isPending, startTransition] = useTransition()

  const handleResume = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (isPending) return
    startTransition(async () => {
      const res = await resumePlaythrough(playthroughId)
      if (res.success) {
        router.refresh()
      }
    })
  }

  return (
    <button
      type="button"
      onClick={handleResume}
      disabled={isPending}
      aria-label={`${t("home_resume_action")} ${gameTitle}`}
      title={`${t("home_resume_action")} ${gameTitle}`}
      className="shrink-0 w-9 h-9 rounded-full bg-primary-tint text-primary-text hover:bg-primary hover:text-white transition-colors flex items-center justify-center cursor-pointer disabled:opacity-50"
    >
      {isPending ? (
        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
      ) : (
        <Play className="w-4 h-4 fill-current translate-x-[1px]" aria-hidden="true" />
      )}
    </button>
  )
}
