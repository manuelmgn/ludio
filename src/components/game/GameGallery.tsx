"use client"

import { useState, useCallback } from "react"
import Image from "next/image"
import { Image as ImageIcon } from "lucide-react"
import { GlassPanel } from "@/components/ui/GlassPanel"
import { ImageLightbox } from "@/components/ui/ImageLightbox"
import { useLanguage } from "@/contexts/LanguageContext"

export interface GalleryImageItem {
  id: string
  url: string
  alt: string
  isMine: boolean
  sourceLabel: string
}

interface GameGalleryProps {
  officialImages: GalleryImageItem[]
  userImages: GalleryImageItem[]
}

export function GameGallery({ officialImages, userImages }: GameGalleryProps) {
  const { t } = useLanguage()
  const [filter, setFilter] = useState<"all" | "mine" | "official">("all")
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null)

  const hasUserImages = userImages.length > 0
  const allImages = [...userImages, ...officialImages]

  const visibleImages =
    filter === "mine" && hasUserImages
      ? userImages
      : filter === "official"
      ? officialImages
      : allImages

  const handleClose = useCallback(() => setLightboxIdx(null), [])
  const handlePrev = useCallback(() => {
    setLightboxIdx((prev) =>
      prev === null ? null : (prev - 1 + visibleImages.length) % visibleImages.length
    )
  }, [visibleImages.length])
  const handleNext = useCallback(() => {
    setLightboxIdx((prev) =>
      prev === null ? null : (prev + 1) % visibleImages.length
    )
  }, [visibleImages.length])

  if (allImages.length === 0) return null

  const activeItem = lightboxIdx !== null ? visibleImages[lightboxIdx] : null

  return (
    <>
      <GlassPanel className="p-5 flex flex-col gap-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-display font-semibold text-white tracking-tight flex items-center gap-2">
            <ImageIcon className="w-4 h-4 text-primary-hover" aria-hidden="true" />
            <span>{t("gallery_title")}</span>
          </h2>

          {hasUserImages ? (
            <div className="flex items-center gap-1 bg-white/[0.04] p-0.5 rounded-lg border border-white/[0.08] text-[11px]">
              <button
                type="button"
                onClick={() => setFilter("all")}
                className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                  filter === "all"
                    ? "bg-white/12 text-white font-medium"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {t("gallery_all")} ({allImages.length})
              </button>
              <button
                type="button"
                onClick={() => setFilter("mine")}
                className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                  filter === "mine"
                    ? "bg-primary/25 text-purple-100 font-medium"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {t("gallery_mine")} ({userImages.length})
              </button>
              {officialImages.length > 0 && (
                <button
                  type="button"
                  onClick={() => setFilter("official")}
                  className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                    filter === "official"
                      ? "bg-white/12 text-white font-medium"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {t("gallery_official")} ({officialImages.length})
                </button>
              )}
            </div>
          ) : (
            <span className="text-[11px] font-mono text-zinc-400">{t("gallery_zoom_hint")}</span>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {visibleImages.map((img, idx) => (
            <button
              key={img.id}
              type="button"
              onClick={() => setLightboxIdx(idx)}
              className={`group relative aspect-video rounded-xl overflow-hidden bg-[#0c0c14] border transition-all cursor-pointer text-left ${
                img.isMine
                  ? "border-primary/35 hover:border-primary/80"
                  : "border-white/10 hover:border-white/30"
              }`}
            >
              <Image
                src={img.url}
                alt={img.alt}
                fill
                sizes="(max-width: 640px) 46vw, 30vw"
                className="object-cover group-hover:scale-105 transition-transform duration-300"
              />
              {img.isMine && (
                <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/75 backdrop-blur-md border border-primary/35 text-[10px] font-mono text-purple-200">
                  {img.sourceLabel}
                </span>
              )}
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/25 transition-colors" />
            </button>
          ))}
        </div>
      </GlassPanel>

      {activeItem && lightboxIdx !== null && (
        <ImageLightbox
          src={activeItem.url}
          alt={activeItem.alt}
          ariaLabel={t("gallery_lightbox_aria")}
          closeLabel={t("gallery_close")}
          badge={activeItem.sourceLabel}
          caption={activeItem.alt}
          counter={`${lightboxIdx + 1} / ${visibleImages.length}`}
          onClose={handleClose}
          onPrev={visibleImages.length > 1 ? handlePrev : undefined}
          onNext={visibleImages.length > 1 ? handleNext : undefined}
          prevLabel={t("gallery_prev")}
          nextLabel={t("gallery_next")}
        />
      )}
    </>
  )
}
