"use client"

import React, { ViewTransition, useState } from "react"
import Image from "next/image"
import { Gamepad2 } from "lucide-react"
import { igdbImageSize } from "@/lib/game-utils"
import { cn } from "./GlassPanel"

export interface GameCoverProps {
  src: string | null
  title: string
  sizes: string
  className?: string
  imageClassName?: string
  igdbSize?: Parameters<typeof igdbImageSize>[1]
  showFallbackTitle?: boolean
  fallbackIconClassName?: string
  priority?: boolean
  loading?: "lazy" | "eager"
  viewTransitionGameId?: string
  children?: React.ReactNode
}

/**
 * Reusable game cover artwork container with automatic `onError` fallback,
 * optional IGDB size rewriting, and optional React 19 `<ViewTransition>` morph.
 */
export function GameCover({
  src,
  title,
  sizes,
  className,
  imageClassName,
  igdbSize,
  showFallbackTitle = false,
  fallbackIconClassName = "w-6 h-6",
  priority = false,
  loading,
  viewTransitionGameId,
  children,
}: GameCoverProps) {
  const targetSize =
    igdbSize === "cover_small" ? "cover_small_2x" : igdbSize ?? "cover_big_2x"
  const resolvedSrc =
    src && src.includes("images.igdb.com")
      ? igdbImageSize(src, targetSize)
      : src
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const hasError = Boolean(resolvedSrc && failedSrc === resolvedSrc)

  const content = (
    <div
      className={cn(
        "overflow-hidden bg-surface-grouped relative ring-1 ring-separator",
        className
      )}
    >
      {resolvedSrc && !hasError ? (
        <Image
          src={resolvedSrc}
          alt={title}
          fill
          sizes={sizes}
          quality={85}
          priority={priority}
          loading={priority ? undefined : loading}
          className={cn("object-cover", imageClassName)}
          onError={() => setFailedSrc(resolvedSrc)}
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-surface-elevated to-surface-grouped p-2">
          <Gamepad2
            className={cn("text-primary-text/60 shrink-0", fallbackIconClassName)}
            aria-hidden="true"
          />
          {showFallbackTitle && (
            <span className="text-purple-100/90 text-center font-medium line-clamp-3 text-xs leading-snug px-1">
              {title}
            </span>
          )}
        </div>
      )}
      {children}
    </div>
  )

  if (viewTransitionGameId) {
    return (
      <ViewTransition
        name={`game-cover-${viewTransitionGameId}`}
        share="game-cover-morph"
        default="none"
      >
        {content}
      </ViewTransition>
    )
  }

  return content
}
