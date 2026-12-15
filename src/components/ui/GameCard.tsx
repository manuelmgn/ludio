"use client"

import { ViewTransition, memo } from "react"
import Link from "next/link"
import { Heart } from "lucide-react"
import { GameCover } from "@/components/ui/GameCover"
import { StatusBadge } from "@/components/ui/StatusBadge"
import { StarRatingDisplay } from "@/components/ui/StarRatingDisplay"
import { cn } from "@/components/ui/GlassPanel"
import { useLanguage } from "@/contexts/LanguageContext"
import { GAME_TYPE_STYLES, type GameType } from "@/lib/game-types"
import { getShortPlatformName, type LibraryStatusKey } from "@/lib/game-utils"

export interface GameCardProps {
  id: string
  title: string
  coverUrl: string | null
  layout?: "poster" | "list"
  firstReleaseDate?: Date | string | null
  releaseYear?: number | null
  /** IGDB rating (catalog cards show it as a subtle corner badge). */
  rating?: number | null
  /** Average of the user's playthrough ratings (0–5). */
  personalRating?: number | null
  status?: LibraryStatusKey | null
  gameType?: GameType | null
  isFavorite?: boolean
  platform?: string | null
  /** Subscription plan name, shown instead of the platform when the game is included in a plan. */
  planName?: string | null
  footer?: React.ReactNode
  /** Overlay control anchored to the cover's bottom-right (e.g. quick add). */
  coverAction?: React.ReactNode
  deferRender?: boolean
  enableCoverTransition?: boolean
}

const chip = "font-mono text-[10px] text-muted truncate"

/** The single game card of the app: poster (grid) or list row. No prices, ever. */
export const GameCard = memo(function GameCard({
  id,
  title,
  coverUrl,
  layout = "poster",
  firstReleaseDate,
  releaseYear,
  rating,
  personalRating,
  status,
  gameType,
  isFavorite = false,
  platform,
  planName,
  footer,
  coverAction,
  deferRender = false,
  enableCoverTransition = true,
}: GameCardProps) {
  const { t } = useLanguage()
  const year = releaseYear ?? (firstReleaseDate ? new Date(firstReleaseDate).getFullYear() : null)
  const typeStyle = gameType && gameType !== "main" ? GAME_TYPE_STYLES[gameType] : null
  const source = planName || (platform ? getShortPlatformName(platform) : null)
  const isList = layout === "list"

  const cover = (
    <GameCover
      src={coverUrl}
      title={title}
      sizes={isList ? "56px" : "(max-width: 640px) 46vw, (max-width: 768px) 31vw, (max-width: 1024px) 23vw, 210px"}
      igdbSize={isList ? "cover_small" : undefined}
      loading={deferRender ? "lazy" : undefined}
      showFallbackTitle={!isList}
      fallbackIconClassName={isList ? "w-5 h-5" : "w-7 h-7"}
      className={cn("rounded-xl", isList ? "w-14 aspect-[3/4] shrink-0" : "w-full aspect-[3/4]")}
      imageClassName="transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105"
    >
      {!isList && (
        <>
          {status ? (
            <div className="absolute top-2 left-2">
              <StatusBadge status={status} size="xs" className="backdrop-blur-md bg-black/55" />
            </div>
          ) : year ? (
            <div className="absolute top-2 left-2 bg-black/70 px-1.5 py-0.5 rounded-md font-mono text-[10px] text-foreground">
              {year}
            </div>
          ) : null}
          {isFavorite ? (
            <div className="absolute top-2 right-2 rounded-full bg-black/55 backdrop-blur-md p-1">
              <Heart className="w-3 h-3 fill-[#ff453a] text-[#ff453a]" aria-label={t("favorite")} />
            </div>
          ) : !status && rating != null ? (
            <div className="absolute top-2 right-2 bg-black/70 px-1.5 py-0.5 rounded-md font-mono text-[10px] text-muted">
              IGDB {Math.round(rating)}
            </div>
          ) : null}
          {typeStyle && (
            <div className={cn("absolute bottom-2 left-2 px-1.5 py-0.5 rounded-md text-[10px] font-status font-semibold border", typeStyle.badgeClass)}>
              {t(typeStyle.i18nKey)}
            </div>
          )}
        </>
      )}
      {coverAction}
    </GameCover>
  )

  const coverContent =
    enableCoverTransition ? (
      <ViewTransition name={`game-cover-${id}`} share="game-cover-morph" default="none">
        {cover}
      </ViewTransition>
    ) : (
      cover
    )

  if (isList) {
    return (
      <Link
        href={`/games/${id}`}
        transitionTypes={["nav-forward"]}
        className={cn(
          "group flex items-center gap-3 rounded-2xl bg-surface border border-separator p-2.5 hover:bg-surface-elevated transition-colors",
          deferRender && "card-defer-render"
        )}
      >
        {coverContent}
        <div className="flex-1 min-w-0 flex flex-col gap-1.5">
          <h3 className="font-display font-semibold text-[15px] leading-snug line-clamp-1">{title}</h3>
          <div className="flex items-center gap-2 flex-wrap">
            {status && <StatusBadge status={status} size="xs" />}
            {source && <span className={chip}>{source}</span>}
            {year && <span className={chip}>{year}</span>}
          </div>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <StarRatingDisplay value={personalRating ?? null} size="xs" />
          {isFavorite && <Heart className="w-3.5 h-3.5 fill-[#ff453a] text-[#ff453a]" aria-label={t("favorite")} />}
        </div>
      </Link>
    )
  }

  return (
    <div className={cn("group flex flex-col gap-2 h-full", deferRender && "card-defer-render")}>
      <Link href={`/games/${id}`} transitionTypes={["nav-forward"]} className="block" aria-label={title}>
        {coverContent}
      </Link>
      <div className="flex flex-col gap-1 px-0.5">
        <Link
          href={`/games/${id}`}
          transitionTypes={["nav-forward"]}
          className="font-display font-semibold text-[13px] leading-snug line-clamp-2 hover:text-primary-text transition-colors"
        >
          {title}
        </Link>
        {(source || personalRating) && (
          <div className="flex items-center justify-between gap-2">
            {source ? <span className={chip}>{source}</span> : <span />}
            <StarRatingDisplay value={personalRating ?? null} size="xs" />
          </div>
        )}
      </div>
      {footer && <div className="mt-auto px-0.5">{footer}</div>}
    </div>
  )
})
