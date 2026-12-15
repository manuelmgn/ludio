"use client"

import { Heading, Bold, Italic, List, Quote, ImagePlus } from "lucide-react"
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

const ACTIONS: { action: MarkdownAction; Icon: typeof Bold; label: string }[] = [
  { action: "heading", Icon: Heading, label: "Título" },
  { action: "bold", Icon: Bold, label: "Negra" },
  { action: "italic", Icon: Italic, label: "Cursiva" },
  { action: "list", Icon: List, label: "Lista" },
  { action: "quote", Icon: Quote, label: "Cita" },
]

/** Minimal Bear-style formatting bar shared by every Markdown surface. */
export function BearToolbar({ onAction, onImage, disabled, trailing, className }: BearToolbarProps) {
  const btn =
    "inline-flex items-center justify-center w-9 h-9 sm:w-8 sm:h-8 rounded-lg text-muted hover:text-foreground hover:bg-fill-tertiary transition-colors cursor-pointer disabled:opacity-40"
  return (
    <div
      role="toolbar"
      aria-label="Formato"
      className={cn("flex items-center gap-0.5 rounded-xl bg-surface-grouped px-1.5 py-1", className)}
    >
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
