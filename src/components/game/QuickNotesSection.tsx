"use client"

import { useState, useTransition } from "react"
import { Check, Loader2 } from "lucide-react"
import { useLanguage } from "@/contexts/LanguageContext"
import { useTransientMessage } from "@/hooks/useTransientMessage"
import { saveQuickNotes, uploadQuickNoteImage } from "@/lib/actions/quick-notes"
import { SectionHeader } from "@/components/ui/SectionHeader"
import { Button } from "@/components/ui/Button"
import { AlertBanner } from "@/components/ui/AlertBanner"
import { MarkdownEditor } from "@/components/markdown/MarkdownEditor"

interface QuickNotesSectionProps {
  libraryEntryId: string
  gameTitle: string
  initialContent: string
}

/** Game-level quick notes (Markdown + inline images). Replaces legacy Canvas & Journal subpages. */
export function QuickNotesSection({
  libraryEntryId,
  gameTitle,
  initialContent,
}: QuickNotesSectionProps) {
  const { t } = useLanguage()
  const [content, setContent] = useState(initialContent)
  const [savedContent, setSavedContent] = useState(initialContent)
  const [isPending, startTransition] = useTransition()
  const [savedFlag, setSavedFlag, clearSaved] = useTransientMessage<string>()
  const [error, setError, clearError] = useTransientMessage<string>()
  const message = savedFlag

  const isDirty = content !== savedContent

  const handleSave = () => {
    clearSaved()
    clearError()
    startTransition(async () => {
      const res = await saveQuickNotes(libraryEntryId, content)
      if (res.success) {
        setSavedContent(content)
        setSavedFlag(t("game_quick_notes_saved"))
      } else {
        setError(res.error || "Erro ao gardar.")
      }
    })
  }

  const handleUploadImage = async (file: File): Promise<string | null> => {
    clearError()
    const fd = new FormData()
    fd.append("file", file)
    const res = await uploadQuickNoteImage(libraryEntryId, fd)
    if (res.success && res.url) return res.url
    setError(res.error || "Erro ao subir a imaxe.")
    return null
  }

  return (
    <section>
      <SectionHeader
        action={
          message ? (
            <span className="inline-flex items-center gap-1 text-xs text-[#6ce58b]">
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              {message}
            </span>
          ) : null
        }
      >
        {t("game_quick_notes")}
      </SectionHeader>
      <div className="rounded-2xl bg-surface border border-separator p-4 flex flex-col gap-3">
        {error && <AlertBanner tone="error">{error}</AlertBanner>}
        <MarkdownEditor
          value={content}
          onChange={setContent}
          placeholder={t("game_quick_notes_placeholder")}
          onUploadImage={handleUploadImage}
          expandTitle={`${t("game_quick_notes")} · ${gameTitle}`}
          minRows={4}
          disabled={isPending}
          footer={
            <div className="flex justify-end pt-1">
              <Button
                type="button"
                size="sm"
                variant={isDirty ? "primary" : "secondary"}
                disabled={!isDirty || isPending}
                onClick={handleSave}
              >
                {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                <span>{t("save")}</span>
              </Button>
            </div>
          }
        />
      </div>
    </section>
  )
}
