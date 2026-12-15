"use client"

import { useCallback, useState } from "react"
import Image from "next/image"
import { ImageLightbox } from "@/components/ui/ImageLightbox"
import { SectionHeader } from "@/components/ui/SectionHeader"
import { SegmentedControl } from "@/components/ui/SegmentedControl"
import { useLanguage } from "@/contexts/LanguageContext"
import { Play } from "lucide-react"
import { cn } from "@/components/ui/GlassPanel"

export interface GalleryImageItem {
  id: string
  url: string
  mediaType?: "image" | "video"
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
    setLightboxIdx((prev) => (prev === null ? null : (prev + 1) % visibleImages.length))
  }, [visibleImages.length])

  if (allImages.length === 0) return null

  const activeItem = lightboxIdx !== null ? visibleImages[lightboxIdx] : null

  return (
    <section>
      <SectionHeader
        action={
          hasUserImages ? (
            <SegmentedControl
              size="sm"
              ariaLabel={t("gallery_title")}
              value={filter}
              onChange={setFilter}
              options={[
                { value: "all", label: `${t("gallery_all")} (${allImages.length})` },
                { value: "mine", label: `${t("gallery_mine")} (${userImages.length})` },
                ...(officialImages.length > 0
                  ? [{ value: "official" as const, label: `${t("gallery_official")} (${officialImages.length})` }]
                  : []),
              ]}
            />
          ) : null
        }
      >
        {t("gallery_title")}
      </SectionHeader>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {visibleImages.map((img, idx) => (
          <button
            key={img.id}
            type="button"
            onClick={() => setLightboxIdx(idx)}
            className={cn(
              "group relative aspect-video rounded-xl overflow-hidden bg-surface-grouped border transition-colors cursor-pointer text-left",
              img.isMine
                ? "border-primary-border hover:border-primary"
                : "border-separator hover:border-separator-strong"
            )}
          >
            {img.mediaType === "video" ? (
              <>
                <video
                  src={img.url}
                  aria-label={img.alt}
                  muted
                  playsInline
                  preload="metadata"
                  className="absolute inset-0 w-full h-full object-cover"
                />
                <span className="absolute inset-0 flex items-center justify-center bg-black/15 group-hover:bg-black/25 transition-colors">
                  <Play className="w-9 h-9 fill-white/80 text-white drop-shadow" aria-hidden="true" />
                </span>
              </>
            ) : (
              <Image
                src={img.url}
                alt={img.alt}
                fill
                sizes="(max-width: 640px) 46vw, 30vw"
                className="object-cover group-hover:scale-105 transition-transform duration-300"
              />
            )}
            {img.isMine && (
              <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/75 backdrop-blur-md text-[10px] font-status font-semibold text-primary-text">
                {img.sourceLabel}
              </span>
            )}
          </button>
        ))}
      </div>

      {activeItem && lightboxIdx !== null && (
        <ImageLightbox
          src={activeItem.url}
          mediaType={activeItem.mediaType}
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
    </section>
  )
}
