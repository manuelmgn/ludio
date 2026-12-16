"use client"

import { useEffect, useRef, useState } from "react"
import {
  Heading,
  Heading1,
  Heading2,
  Heading3,
  Heading4,
  Bold,
  Italic,
  List,
  Quote,
  ImagePlus,
} from "lucide-react"
import { cn } from "@/components/ui/GlassPanel"
import type { MarkdownAction } from "@/lib/markdown-format"

interface BearToolbarProps {
  onAction: (action: MarkdownAction) => void
  /** Present only when image upload is available for this editor. */
  onImage?: () => void
  disabled?: boolean
  /** Extra controls aligned to the right (e.g. the expand button). */
  trailing?: React.ReactNode
  className?: string
}

const HEADING_ACTIONS: { action: MarkdownAction; Icon: typeof Heading1; label: string }[] = [
  { action: "h1", Icon: Heading1, label: "Título 1" },
  { action: "h2", Icon: Heading2, label: "Título 2" },
  { action: "h3", Icon: Heading3, label: "Título 3" },
  { action: "h4", Icon: Heading4, label: "Título 4" },
]

const ACTIONS: { action: MarkdownAction; Icon: typeof Bold; label: string }[] = [
  { action: "bold", Icon: Bold, label: "Negra" },
  { action: "italic", Icon: Italic, label: "Cursiva" },
  { action: "list", Icon: List, label: "Lista" },
  { action: "quote", Icon: Quote, label: "Cita" },
]

/** Minimal Bear-style formatting bar shared by every Markdown surface. */
export function BearToolbar({ onAction, onImage, disabled, trailing, className }: BearToolbarProps) {
  const [headingsOpen, setHeadingsOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!headingsOpen) return
    const handlePointerDown = (event: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setHeadingsOpen(false)
      }
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setHeadingsOpen(false)
    }
    document.addEventListener("pointerdown", handlePointerDown)
    document.addEventListener("keydown", handleKeyDown)
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown)
      document.removeEventListener("keydown", handleKeyDown)
    }
  }, [headingsOpen])

  const btn =
    "inline-flex items-center justify-center w-9 h-9 sm:w-8 sm:h-8 rounded-lg text-muted hover:text-foreground hover:bg-fill-tertiary transition-colors cursor-pointer disabled:opacity-40"

  return (
    <div
      role="toolbar"
      aria-label="Formato"
      className={cn("flex items-center gap-0.5 rounded-xl bg-surface-grouped px-1.5 py-1", className)}
    >
      <div ref={menuRef} className="relative">
        <button
          type="button"
          disabled={disabled}
          aria-label="Título"
          title="Título"
          aria-expanded={headingsOpen}
          aria-haspopup="menu"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setHeadingsOpen((open) => !open)}
          className={cn(btn, headingsOpen && "bg-fill-tertiary text-foreground")}
        >
          <Heading className="w-4 h-4" aria-hidden="true" />
        </button>
        {headingsOpen && !disabled && (
          <div
            role="menu"
            aria-label="Niveis de título"
            className="absolute left-0 top-full mt-1.5 z-30 flex items-center gap-0.5 rounded-xl bg-surface-elevated border border-separator p-1 shadow-lg"
          >
            {HEADING_ACTIONS.map(({ action, Icon, label }) => (
              <button
                key={action}
                type="button"
                role="menuitem"
                disabled={disabled}
                aria-label={label}
                title={label}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onAction(action)
                  setHeadingsOpen(false)
                }}
                className={btn}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
              </button>
            ))}
          </div>
        )}
      </div>
      {ACTIONS.map(({ action, Icon, label }) => (
        <button
          key={action}
          type="button"
          disabled={disabled}
          aria-label={label}
          title={label}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onAction(action)}
          className={btn}
        >
          <Icon className="w-4 h-4" aria-hidden="true" />
        </button>
      ))}
      {onImage && (
        <button type="button" disabled={disabled} aria-label="Imaxe" title="Imaxe" onClick={onImage} className={btn}>
          <ImagePlus className="w-4 h-4" aria-hidden="true" />
        </button>
      )}
      {trailing && <span className="ml-auto flex items-center">{trailing}</span>}
    </div>
  )
}
