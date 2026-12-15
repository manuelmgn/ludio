"use client"

import { useEffect, useRef } from "react"
import Image from "next/image"
import { X, ChevronLeft, ChevronRight } from "lucide-react"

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
 * Unified accessible lightbox modal with body scroll lock, Escape/Arrow keyboard
 * navigation, and automatic focus on the close control.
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

  useEffect(() => {
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    closeRef.current?.focus()

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault()
        onClose()
      } else if (e.key === "ArrowLeft" && onPrev) {
        e.preventDefault()
        onPrev()
      } else if (e.key === "ArrowRight" && onNext) {
        e.preventDefault()
        onNext()
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [onClose, onPrev, onNext])

  const hasHeaderMeta = Boolean(badge || caption || counter)

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xl flex items-center justify-center px-4 pt-[max(1rem,env(safe-area-inset-top,0px))] pb-[max(1rem,env(safe-area-inset-bottom,0px))]"
      onClick={onClose}
    >
      <div
        className="relative max-w-5xl max-h-[88dvh] w-full flex flex-col gap-3"
        onClick={(e) => e.stopPropagation()}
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
              onClick={onClose}
              aria-label={closeLabel}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-mono border border-white/15 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
              {closeButtonText && <span>{closeButtonText}</span>}
            </button>
          </div>
        </div>

        <div className="relative w-full h-[76dvh] rounded-2xl overflow-hidden border border-white/15 bg-[#0a0a12] shadow-2xl">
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
      </div>
    </div>
  )
}
