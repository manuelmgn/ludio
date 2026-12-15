"use client"

import React, { useRef, useState } from "react"
import { Maximize2 } from "lucide-react"
import { Modal } from "@/components/ui/Modal"
import { SegmentedControl } from "@/components/ui/SegmentedControl"
import { cn } from "@/components/ui/GlassPanel"
import { useLanguage } from "@/contexts/LanguageContext"
import {
  applyMarkdownAction,
  insertAtCursor,
  type MarkdownAction,
  type TextEdit,
} from "@/lib/markdown-format"
import { BearToolbar } from "./BearToolbar"
import { MarkdownRenderer } from "./MarkdownRenderer"

interface MarkdownEditorProps {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  /** Uploads an image and returns its public URL (null on failure). Enables the image button. */
  onUploadImage?: (file: File) => Promise<string | null>
  /** Adds a fullscreen toggle (default true). Disabled inside the fullscreen modal itself. */
  allowExpand?: boolean
  /** Title shown in the fullscreen modal. */
  expandTitle?: React.ReactNode
  /** Rendered under the editor (e.g. Save / Captura / Reseña buttons). */
  footer?: React.ReactNode
  minRows?: number
  disabled?: boolean
  className?: string
}

/** Shared Markdown editor: textarea + Bear toolbar + Escribir/Lectura + inline images + fullscreen. */
export function MarkdownEditor({
  value,
  onChange,
  placeholder,
  onUploadImage,
  allowExpand = true,
  expandTitle,
  footer,
  minRows = 5,
  disabled,
  className,
}: MarkdownEditorProps) {
  const { t } = useLanguage()
  const ref = useRef<HTMLTextAreaElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const [mode, setMode] = useState<"write" | "read">("write")
  const [expanded, setExpanded] = useState(false)
  const [uploading, setUploading] = useState(false)

  const commit = (edit: TextEdit) => {
    onChange(edit.value)
    requestAnimationFrame(() => {
      const el = ref.current
      if (!el) return
      el.focus()
      el.setSelectionRange(edit.selectionStart, edit.selectionEnd)
    })
  }

  const selection = () => ({
    start: ref.current?.selectionStart ?? value.length,
    end: ref.current?.selectionEnd ?? value.length,
  })

  const onAction = (action: MarkdownAction) => {
    const { start, end } = selection()
    commit(applyMarkdownAction(action, value, start, end))
  }

  const onFile = async (file: File | undefined) => {
    if (!file || !onUploadImage) return
    setUploading(true)
    const url = await onUploadImage(file)
    setUploading(false)
    if (url) {
      const { start, end } = selection()
      commit(insertAtCursor(value, start, end, `![](${url})`))
    }
  }

  const editor = (inFullscreen: boolean) => (
    <div className={cn("flex flex-col gap-2", inFullscreen && "h-full p-4 sm:p-6 max-w-3xl mx-auto w-full", className)}>
      <div className="flex items-center gap-2 justify-between">
        <SegmentedControl
          size="sm"
          ariaLabel="Modo"
          value={mode}
          onChange={setMode}
          options={[
            { value: "write", label: t("md_write") },
            { value: "read", label: t("md_read") },
          ]}
        />
      </div>
      {mode === "write" ? (
        <>
          <BearToolbar
            onAction={onAction}
            onImage={onUploadImage ? () => fileRef.current?.click() : undefined}
            disabled={disabled || uploading}
            trailing={
              allowExpand && !inFullscreen ? (
                <button
                  type="button"
                  onClick={() => setExpanded(true)}
                  aria-label={t("md_expand")}
                  title={t("md_expand")}
                  className="inline-flex items-center gap-1.5 px-2 h-8 rounded-lg text-xs font-semibold text-muted hover:text-foreground hover:bg-fill-tertiary cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">{t("md_expand")}</span>
                </button>
              ) : undefined
            }
          />
          <textarea
            ref={ref}
            value={value}
            disabled={disabled}
            placeholder={placeholder}
            rows={inFullscreen ? undefined : minRows}
            onChange={(e) => onChange(e.target.value)}
            className={cn(
              "w-full resize-y rounded-xl bg-surface-grouped px-4 py-3 text-[15px] leading-relaxed text-foreground placeholder:text-label-tertiary focus:outline-2 focus:outline-primary",
              inFullscreen && "flex-1 min-h-[50dvh] resize-none"
            )}
          />
          {onUploadImage && (
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => {
                void onFile(e.target.files?.[0])
                e.target.value = ""
              }}
            />
          )}
        </>
      ) : (
        <div className={cn("rounded-xl bg-surface-grouped px-4 py-3 min-h-[8rem]", inFullscreen && "flex-1 overflow-y-auto")}>
          {value.trim() ? <MarkdownRenderer source={value} /> : <p className="text-label-tertiary text-sm">{t("md_empty")}</p>}
        </div>
      )}
      {!inFullscreen && footer}
    </div>
  )

  return (
    <>
      {!expanded && editor(false)}
      {allowExpand && (
        <Modal open={expanded} onClose={() => setExpanded(false)} variant="fullscreen" title={expandTitle}>
          {editor(true)}
        </Modal>
      )}
    </>
  )
}
