import React from "react"
import Link from "next/link"
import { ArrowLeft, ArrowRight, Star } from "lucide-react"
import { GlassPanel } from "@/components/ui/GlassPanel"
import { buttonVariants } from "@/components/ui/Button"

interface NotInLibraryStateProps {
  gameId: string
  icon: React.ReactNode
  title: string
  description: string
  ctaLabel: string
}

/**
 * Centered guard shown on game subpages (Canvas / Journal) when the user has
 * not added the game to their library yet.
 */
export function NotInLibraryState({
  gameId,
  icon,
  title,
  description,
  ctaLabel,
}: NotInLibraryStateProps) {
  return (
    <div className="flex flex-1 items-center justify-center p-8">
      <GlassPanel className="text-center max-w-md p-8 flex flex-col items-center gap-3">
        <span className="w-12 h-12 rounded-2xl bg-primary/15 border border-primary/30 flex items-center justify-center text-primary-hover">
          {icon}
        </span>
        <p className="text-white font-display font-semibold text-base">{title}</p>
        <p className="text-zinc-400 text-xs font-sans leading-relaxed">{description}</p>
        <Link
          href={`/games/${gameId}`}
          transitionTypes={["nav-back"]}
          className={buttonVariants({ variant: "primary", size: "sm", className: "mt-2" })}
        >
          <span>{ctaLabel}</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </Link>
      </GlassPanel>
    </div>
  )
}

interface GameSubpageHeaderProps {
  gameId: string
  gameTitle: string
  releaseYear: number | null
  igdbRating: number | null
  backLabel: string
  switchHref: string
  switchLabel: string
  switchIcon: React.ReactNode
  icon: React.ReactNode
  heading: string
  description?: string
}

/**
 * Unified top breadcrumb bar, sibling switcher (Canvas <-> Journal), and title
 * header shared by game subpages.
 */
export function GameSubpageHeader({
  gameId,
  gameTitle,
  releaseYear,
  igdbRating,
  backLabel,
  switchHref,
  switchLabel,
  switchIcon,
  icon,
  heading,
  description,
}: GameSubpageHeaderProps) {
  return (
    <>
      <div className="flex items-center justify-between pb-4 border-b border-white/[0.08] flex-wrap gap-3">
        <Link
          href={`/games/${gameId}`}
          transitionTypes={["nav-back"]}
          className="inline-flex items-center gap-1.5 text-zinc-400 hover:text-white transition-colors text-xs sm:text-sm font-sans"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>
            {backLabel}: <strong className="text-zinc-200">{gameTitle}</strong>
          </span>
        </Link>

        <Link
          href={switchHref}
          className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider px-3.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-purple-200 border border-primary/30 transition-colors"
        >
          {switchIcon}
          <span>{switchLabel}</span>
        </Link>
      </div>

      <div className="w-full flex flex-col items-start">
        <div className="flex items-center gap-3 flex-wrap">
          <span className="w-10 h-10 rounded-xl bg-primary/15 border border-primary/30 flex items-center justify-center text-primary-hover">
            {icon}
          </span>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-white tracking-tight">
            {heading}
          </h1>
          {releaseYear !== null && (
            <span className="text-xs font-mono text-zinc-300 bg-white/[0.05] border border-white/10 px-2.5 py-0.5 rounded-full">
              {releaseYear}
            </span>
          )}
          {igdbRating !== null && (
            <span className="inline-flex items-center gap-1 text-xs font-mono text-amber-300 bg-amber-950/40 border border-amber-500/30 px-2.5 py-0.5 rounded-full">
              <Star className="w-3 h-3 fill-amber-400 text-amber-400" aria-hidden="true" />
              <span>{igdbRating}</span>
            </span>
          )}
        </div>
        {description && (
          <p className="text-zinc-400 font-sans text-xs sm:text-sm mt-2">{description}</p>
        )}
      </div>
    </>
  )
}
