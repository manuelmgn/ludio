"use client"

import { useEffect, useRef } from "react"
import Image from "next/image"
import { X, ChevronLeft, ChevronRight } from "lucide-react"
import { useModalDialog } from "@/hooks/useModalDialog"

export interface ImageLightboxProps {
  src: string
  mediaType?: "image" | "video"
  alt: string
  ariaLabel: string
  closeLabel: string
  closeButtonText?: string
  badge?: string
  caption?: string
  counter?: string
  onClose: () => void
  onPrev?: () => void
  onNext?: () => void
  prevLabel?: string
  nextLabel?: string
}

/**
 * Unified accessible native `<dialog>` lightbox in the top layer with Arrow keyboard
 * navigation, light-dismiss backdrop, and safe-area centered positioning.
 */
export function ImageLightbox({
  src,
  mediaType = "image",
  alt,
  ariaLabel,
  closeLabel,
  closeButtonText,
  badge,
  caption,
  counter,
  onClose,
  onPrev,
  onNext,
  prevLabel = "Previous",
  nextLabel = "Next",
}: ImageLightboxProps) {
  const closeRef = useRef<HTMLButtonElement>(null)
  const { dialogRef, requestClose } = useModalDialog({ open: true, onClose, lightDismiss: true })

  useEffect(() => {
    closeRef.current?.focus()

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" && onPrev) {
        e.preventDefault()
        onPrev()
      } else if (e.key === "ArrowRight" && onNext) {
        e.preventDefault()
        onNext()
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => {
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [onPrev, onNext])

  const hasHeaderMeta = Boolean(badge || caption || counter)

  return (
    <dialog
      ref={dialogRef}
      aria-label={ariaLabel}
      {...({ closedby: "any" } as Record<string, string>)}
      className="dex-lightbox open:flex flex-col gap-3 m-auto w-[calc(100%-2rem)] max-w-5xl max-h-[calc(100dvh-2rem-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px))] p-0 border-0 bg-transparent text-foreground overflow-hidden"
    >
      <div
        className={`flex items-center gap-3 shrink-0 text-xs text-zinc-300 ${
          hasHeaderMeta ? "justify-between" : "justify-end"
        }`}
      >
        {hasHeaderMeta && (
          <div className="flex items-center gap-2 min-w-0">
            {badge && (
              <span className="px-2 py-0.5 rounded-md bg-white/10 font-mono text-[11px] text-zinc-200 shrink-0">
                {badge}
              </span>
            )}
            {caption && <span className="truncate">{caption}</span>}
          </div>
        )}

        <div className="flex items-center gap-2 shrink-0">
          {counter && <span className="font-mono text-zinc-400 tabular-nums">{counter}</span>}
          <button
            ref={closeRef}
            type="button"
            onClick={requestClose}
            aria-label={closeLabel}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-mono border border-white/15 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
            {closeButtonText && <span>{closeButtonText}</span>}
          </button>
        </div>
      </div>

      <div className="relative w-full h-[76dvh] min-h-0 rounded-2xl overflow-hidden border border-white/15 bg-[#0a0a12] shadow-2xl">
        {mediaType === "video" ? (
          <video
            key={src}
            src={src}
            aria-label={alt}
            controls
            autoPlay
            playsInline
            className="w-full h-full object-contain"
          />
        ) : (
          <Image src={src} alt={alt} fill sizes="95vw" className="object-contain" />
        )}

        {onPrev && (
          <button
            type="button"
            onClick={onPrev}
            aria-label={prevLabel}
            className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/70 hover:bg-black/90 border border-white/15 flex items-center justify-center text-white transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" aria-hidden="true" />
          </button>
        )}

        {onNext && (
          <button
            type="button"
            onClick={onNext}
            aria-label={nextLabel}
            className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/70 hover:bg-black/90 border border-white/15 flex items-center justify-center text-white transition-colors cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" aria-hidden="true" />
          </button>
        )}
      </div>
    </dialog>
  )
}
