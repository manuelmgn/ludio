"use client"

import { useState, useTransition, useRef } from "react"
import { useRouter } from "next/navigation"
import { PenLine, Save } from "lucide-react"
import { GlassPanel } from "@/components/ui/GlassPanel"
import { Button } from "@/components/ui/Button"
import { AlertBanner } from "@/components/ui/AlertBanner"
import { FileInput } from "@/components/ui/FileInput"
import { Select } from "@/components/ui/Select"
import { addJournalEntry } from "@/lib/actions/journal"
import { PRIVACY_OPTIONS } from "@/lib/game-utils"
import { useTransientMessage } from "@/hooks/useTransientMessage"
import { useLanguage } from "@/contexts/LanguageContext"

interface JournalEditorProps {
  libraryEntryId: string
}

export function JournalEditor({ libraryEntryId }: JournalEditorProps) {
  const router = useRouter()
  const { t } = useLanguage()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [success, showSuccess, clearSuccess] = useTransientMessage<boolean>(3000)
  const [content, setContent] = useState("")
  const [hasFile, setHasFile] = useState(false)
  const formRef = useRef<HTMLFormElement>(null)

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!content.trim() && !hasFile) return
    clearSuccess()
    setError(null)

    const formData = new FormData(e.currentTarget)

    startTransition(async () => {
      try {
        const result = await addJournalEntry(libraryEntryId, formData)

        if (result.success) {
          formRef.current?.reset()
          setContent("")
          setHasFile(false)
          showSuccess(true, { autoDismiss: true })
          router.refresh()
        } else {
          setError(result.error || t("journal_entry_save_error"))
        }
      } catch {
        setError(t("journal_entry_save_error"))
      }
    })
  }

  return (
    <GlassPanel className="w-full">
      <h3 className="text-lg font-display font-semibold text-white mb-4 flex items-center gap-2">
        <PenLine className="w-4 h-4 text-primary-hover" aria-hidden="true" />
        <span>{t("journal_add_title")}</span>
      </h3>

      {error && <AlertBanner tone="error" className="mb-4">{error}</AlertBanner>}
      {success && <AlertBanner tone="success" className="mb-4">{t("journal_saved_success")}</AlertBanner>}

      <form ref={formRef} onSubmit={handleSubmit} className="flex flex-col gap-4">
        <textarea
          name="content"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder={t("journal_notes_placeholder")}
          aria-label={t("journal_entry_aria")}
          disabled={isPending}
          rows={4}
          className="rounded-xl border border-white/10 bg-[#0b0b12]/80 p-4 text-zinc-100 placeholder-zinc-400 focus:outline-2 focus:outline-transparent focus:border-primary/60 focus:ring-2 focus:ring-primary/20 transition-all font-sans resize-y text-sm leading-relaxed"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FileInput
            id="journal-image-input"
            label={t("journal_screenshot_label")}
            name="image"
            accept="image/*"
            disabled={isPending}
            onChange={(e) => setHasFile(Boolean(e.target.files?.[0]))}
          />

          <Select
            id="journal-privacy-select"
            label={t("journal_privacy_label")}
            name="privacyLevel"
            size="sm"
            disabled={isPending}
            className="h-[42px]"
          >
            {PRIVACY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {t(opt.i18nKey)}
              </option>
            ))}
          </Select>
        </div>

        <div className="flex justify-end mt-1">
          <Button type="submit" disabled={isPending || (!content.trim() && !hasFile)}>
            <Save className="w-4 h-4" aria-hidden="true" />
            <span>{isPending ? t("journal_saving_btn") : t("journal_save_btn")}</span>
          </Button>
        </div>
      </form>
    </GlassPanel>
  )
}
