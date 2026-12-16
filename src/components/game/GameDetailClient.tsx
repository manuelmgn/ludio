"use client"

import { useEffect, useRef, useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft, ChevronLeft, ChevronRight, Heart, MoreHorizontal, Plus, Star, Users } from "lucide-react"
import { useLanguage } from "@/contexts/LanguageContext"
import type { OwnershipStatus } from "@generated/prisma/enums"
import {
  OWNERSHIP_OPTIONS,
  formatDisplayDate,
  getShortPlatformName,
  type LibraryStatusKey,
} from "@/lib/game-utils"
import {
  removeGameFromLibrary,
  toggleFavoriteGame,
  updateGameOwnership,
} from "@/lib/actions/library"
import { Button } from "@/components/ui/Button"
import { Select } from "@/components/ui/Select"
import { GameCover } from "@/components/ui/GameCover"
import { StatusBadge } from "@/components/ui/StatusBadge"
import { SectionHeader } from "@/components/ui/SectionHeader"
import { InsetList, InsetRow } from "@/components/ui/InsetList"
import { StarRatingDisplay } from "@/components/ui/StarRatingDisplay"
import { ConfirmDeleteInline } from "@/components/ui/ConfirmDeleteInline"
import { IosGlassButton } from "@/components/ui/MobileNavBar"
import { cn } from "@/components/ui/GlassPanel"
import { AddToLibraryModal, type PlanOption, type StoreOption } from "@/components/game/AddToLibraryModal"
import { QuickNotesSection } from "@/components/game/QuickNotesSection"
import { EconomySection, type EconomyPlaythroughItem } from "@/components/game/EconomySection"
import { GameGallery, type GalleryImageItem } from "@/components/game/GameGallery"
import { PlaythroughModal, type FullPlaythroughData } from "@/components/game/PlaythroughModal"

interface GameDetailClientProps {
  game: {
    id: string
    title: string
    coverUrl: string | null
    releaseYear: number | null
    formattedReleaseDate: string | null
    igdbRating: number | null
    summary: string | null
    developers: string[]
    publishers: string[]
    genres: string[]
    gameModes: string[]
    platforms: string[]
  }
  inLibrary: boolean
  libraryEntryId: string | null
  effectiveStatus: LibraryStatusKey | null
  initialIsFavorite: boolean
  initialOwnership: OwnershipStatus | null
  initialQuickNotes: string
  averageRating: number | null
  playthroughs: FullPlaythroughData[]
  economyItems: EconomyPlaythroughItem[]
  officialImages: GalleryImageItem[]
  userImages: GalleryImageItem[]
  customPlatforms: string[]
  companionSuggestions: string[]
  stores: StoreOption[]
  plans: PlanOption[]
  initialPlaythroughId: string | null
}

export function GameDetailClient({
  game,
  inLibrary,
  libraryEntryId,
  effectiveStatus,
  initialIsFavorite,
  initialOwnership,
  initialQuickNotes,
  averageRating,
  playthroughs,
  economyItems,
  officialImages,
  userImages,
  customPlatforms,
  companionSuggestions,
  stores,
  plans,
  initialPlaythroughId,
}: GameDetailClientProps) {
  const { language, t } = useLanguage()
  const router = useRouter()
  const [isFavorite, setIsFavorite] = useState(initialIsFavorite)
  const [ownership, setOwnership] = useState<OwnershipStatus | null>(initialOwnership)
  const [isPending, startTransition] = useTransition()
  const [addModalOpen, setAddModalOpen] = useState(false)
  const [summaryExpanded, setSummaryExpanded] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const mobileMenuRef = useRef<HTMLDivElement>(null)
  const [selectedPlaythroughId, setSelectedPlaythroughId] = useState<string | null>(
    initialPlaythroughId
  )

  useEffect(() => {
    if (!mobileMenuOpen) return
    const onPointer = (e: PointerEvent) => {
      if (!mobileMenuRef.current?.contains(e.target as Node)) setMobileMenuOpen(false)
    }
    document.addEventListener("pointerdown", onPointer)
    return () => document.removeEventListener("pointerdown", onPointer)
  }, [mobileMenuOpen])

  const selectedPlaythrough =
    playthroughs.find((p) => p.id === selectedPlaythroughId) ?? null

  const handleToggleFavorite = () => {
    const next = !isFavorite
    setIsFavorite(next)
    startTransition(async () => {
      const res = await toggleFavoriteGame(game.id)
      if (res.success && res.isFavorite !== undefined) {
        setIsFavorite(res.isFavorite)
        router.refresh()
      } else {
        setIsFavorite(!next)
      }
    })
  }

  const handleOwnershipChange = (raw: string) => {
    const next = (raw || null) as OwnershipStatus | null
    const prev = ownership
    setOwnership(next)
    startTransition(async () => {
      const res = await updateGameOwnership(game.id, next)
      if (res.success) {
        setOwnership(res.ownership ?? null)
        router.refresh()
      } else {
        setOwnership(prev)
      }
    })
  }

  const handleRemoveFromLibrary = () => {
    startTransition(async () => {
      const res = await removeGameFromLibrary(game.id)
      if (res.success) {
        router.push("/library")
        router.refresh()
      }
    })
  }

  const eyebrowParts = [
    game.releaseYear ? String(game.releaseYear) : null,
    game.genres.slice(0, 3).join(" · ") || null,
  ].filter(Boolean)

  const companies = [
    game.developers.slice(0, 2).join(", "),
    game.publishers.slice(0, 2).join(", "),
  ]
    .filter(Boolean)
    .join(" · ")

  const isLongSummary = Boolean(game.summary && game.summary.length > 320)

  return (
    <div className="flex flex-col gap-6">
      {/* Mobile iOS 26 top navigation row: circular Back ‹ + ··· menu (no fixed bar / no top gap) */}
      <div className="flex md:hidden items-center justify-between -mt-1">
        <IosGlassButton
          href="/library"
          transitionTypes={["nav-back"]}
          ariaLabel={t("library")}
        >
          <ChevronLeft className="w-5 h-5 -ml-0.5" aria-hidden="true" />
        </IosGlassButton>

        {inLibrary ? (
          <div ref={mobileMenuRef} className="relative">
            <IosGlassButton
              onClick={() => setMobileMenuOpen((v) => !v)}
              ariaLabel={t("more_options")}
            >
              <MoreHorizontal className="w-[18px] h-[18px]" aria-hidden="true" />
            </IosGlassButton>

            {mobileMenuOpen && (
              <div className="popover-enter origin-top-right absolute right-0 top-[calc(100%+8px)] w-52 rounded-2xl bg-surface-elevated/95 backdrop-blur-2xl border border-separator-strong shadow-2xl overflow-hidden divide-y divide-separator z-50">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false)
                    setAddModalOpen(true)
                  }}
                  className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-foreground hover:bg-fill-tertiary cursor-pointer"
                >
                  <span>{t("playthrough_new")}</span>
                  <Plus className="w-4 h-4 text-muted" aria-hidden="true" />
                </button>
                <div className="px-2 py-2 flex items-center justify-center">
                  <ConfirmDeleteInline
                    showLabel
                    label={t("delete")}
                    disabled={isPending}
                    onConfirm={handleRemoveFromLibrary}
                    className="w-full justify-center"
                  />
                </div>
              </div>
            )}
          </div>
        ) : (
          <IosGlassButton
            variant="accent"
            onClick={() => setAddModalOpen(true)}
            ariaLabel={t("add_to_library")}
          >
            <Plus className="w-[18px] h-[18px]" aria-hidden="true" />
          </IosGlassButton>
        )}
      </div>

      {/* Desktop Back breadcrumb */}
      <Link
        href="/library"
        transitionTypes={["nav-back"]}
        className="hidden md:inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-foreground transition-colors self-start"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        <span>{t("library")}</span>
      </Link>

      {/* Hero: Desktop balanced center-aligned cover + metadata; Mobile compact side-by-side */}
      <header className="flex flex-col gap-4">
        <div className="flex items-start sm:items-center gap-4 sm:gap-6">
          <div className="relative shrink-0 w-24 sm:w-44">
            <GameCover
              src={game.coverUrl}
              title={game.title}
              sizes="(max-width: 640px) 96px, 176px"
              priority
              viewTransitionGameId={game.id}
              className="w-full aspect-[3/4] rounded-2xl"
            >
              {game.igdbRating !== null && (
                <div className="hidden sm:inline-flex items-center gap-1 absolute bottom-2 left-2 rounded-md bg-black/75 backdrop-blur-md px-2 py-0.5 font-mono text-[11px] text-foreground">
                  IGDB {Math.round(game.igdbRating)}
                </div>
              )}
            </GameCover>
          </div>

          <div className="flex-1 min-w-0 flex flex-col gap-2 sm:gap-2.5">
            <div className="flex items-center gap-2 flex-wrap">
              {effectiveStatus && <StatusBadge status={effectiveStatus} size="sm" />}
              {eyebrowParts.length > 0 && (
                <span className="text-xs sm:text-sm text-muted">
                  {eyebrowParts.join(" · ")}
                </span>
              )}
            </div>

            <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-foreground leading-tight">
              {game.title}
            </h1>

            {companies && <p className="text-sm text-muted">{companies}</p>}

            {/* Desktop actions */}
            <div className="hidden sm:flex items-center gap-2.5 pt-1 flex-wrap">
              <Button type="button" size="sm" onClick={() => setAddModalOpen(true)}>
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>{inLibrary ? t("playthrough_new") : t("add_to_library")}</span>
              </Button>
              {inLibrary && (
                <>
                  <Button
                    type="button"
                    size="sm"
                    variant={isFavorite ? "tinted" : "secondary"}
                    disabled={isPending}
                    onClick={handleToggleFavorite}
                    aria-pressed={isFavorite}
                  >
                    <Heart
                      className={cn("w-4 h-4", isFavorite && "fill-[#ff453a] text-[#ff453a]")}
                      aria-hidden="true"
                    />
                    <span>{t("favorite")}</span>
                  </Button>
                  <ConfirmDeleteInline
                    showLabel
                    label={t("delete")}
                    disabled={isPending}
                    onConfirm={handleRemoveFromLibrary}
                  />
                </>
              )}
            </div>
          </div>
        </div>

        {/* Mobile actions (Favorito ALWAYS includes text!) */}
        <div className="flex sm:hidden items-center gap-2 flex-wrap">
          <Button type="button" size="sm" className="flex-1" onClick={() => setAddModalOpen(true)}>
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>{inLibrary ? t("playthrough_new") : t("add_to_library")}</span>
          </Button>
          {inLibrary && (
            <>
              <Button
                type="button"
                size="sm"
                variant={isFavorite ? "tinted" : "secondary"}
                disabled={isPending}
                onClick={handleToggleFavorite}
                aria-pressed={isFavorite}
              >
                <Heart
                  className={cn("w-4 h-4", isFavorite && "fill-[#ff453a] text-[#ff453a]")}
                  aria-hidden="true"
                />
                <span>{t("favorite")}</span>
              </Button>
              <ConfirmDeleteInline
                label={t("delete")}
                disabled={isPending}
                onConfirm={handleRemoveFromLibrary}
              />
            </>
          )}
        </div>
      </header>

      {/* Main 2-column grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {/* Left column: Playthroughs, Quick Notes, About, Gallery */}
        <div className="lg:col-span-8 flex flex-col gap-7">
          {/* Playthroughs (reverse chronological #N -> #1, no count badge, no prices, 1-line top row) */}
          {inLibrary && (
            <section>
              <SectionHeader>{t("game_playthroughs_title")}</SectionHeader>
              {playthroughs.length > 0 ? (
                <InsetList>
                  {playthroughs.map((pt) => {
                    const notesCount = pt.journalEntries.length
                    const shortPlatform = getShortPlatformName(pt.platform)
                    const dateDesktop = [
                      pt.startDate ? formatDisplayDate(pt.startDate, false, language) : null,
                      pt.endDate ? formatDisplayDate(pt.endDate, false, language) : null,
                    ]
                      .filter(Boolean)
                      .join(" → ")
                    const dateMobile = [
                      pt.startDate ? formatDisplayDate(pt.startDate, true) : null,
                      pt.endDate ? formatDisplayDate(pt.endDate, true) : null,
                    ]
                      .filter(Boolean)
                      .join(" → ")

                    return (
                      <button
                        key={pt.id}
                        type="button"
                        onClick={() => setSelectedPlaythroughId(pt.id)}
                        className="w-full px-4 py-3.5 text-left flex items-center gap-3 hover:bg-fill-tertiary transition-colors cursor-pointer"
                      >
                        <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                          {/* Strictly 1 line */}
                          <div className="flex items-center justify-between gap-2 flex-nowrap">
                            <div className="flex items-center gap-2 min-w-0 flex-nowrap">
                              <span className="font-mono text-xs text-label-tertiary shrink-0">
                                #{pt.number}
                              </span>
                              <StatusBadge status={pt.status} size="xs" />
                              <span className="text-xs font-medium text-muted truncate sm:hidden">
                                {shortPlatform}
                              </span>
                              <span className="hidden sm:inline text-xs font-medium text-muted truncate">
                                {pt.platform}
                              </span>
                            </div>
                            {pt.rating != null && pt.rating > 0 && (
                              <span className="inline-flex items-center gap-1 font-mono text-xs text-star shrink-0 tabular-nums">
                                <Star className="w-3 h-3 fill-star text-star" aria-hidden="true" />
                                {pt.rating}/5
                              </span>
                            )}
                          </div>

                          {(dateDesktop || notesCount > 0) && (
                            <p className="font-mono text-[11px] text-label-tertiary truncate">
                              {dateMobile && <span className="sm:hidden">{dateMobile}</span>}
                              {dateDesktop && <span className="hidden sm:inline">{dateDesktop}</span>}
                              {notesCount > 0 && (
                                <>
                                  {dateDesktop ? " · " : ""}
                                  {notesCount}{" "}
                                  {notesCount === 1 ? t("game_notes_count_one") : t("game_notes_count_many")}
                                </>
                              )}
                            </p>
                          )}

                          {pt.companions.length > 0 && (
                            <div
                              className="flex flex-wrap items-center gap-1"
                              aria-label={t("playthrough_company_label")}
                            >
                              <Users className="w-3 h-3 text-label-tertiary shrink-0 mr-0.5" aria-hidden="true" />
                              {pt.companions.map((name) => (
                                <span
                                  key={name.toLowerCase()}
                                  className="rounded-md bg-fill-tertiary px-1.5 py-0.5 text-[10px] font-medium text-muted"
                                >
                                  {name}
                                </span>
                              ))}
                            </div>
                          )}

                          {pt.review && (
                            <p className="text-xs text-muted italic line-clamp-2">
                              &ldquo;{pt.review}&rdquo;
                            </p>
                          )}
                        </div>
                        <ChevronRight className="w-4 h-4 text-label-tertiary shrink-0" aria-hidden="true" />
                      </button>
                    )
                  })}
                </InsetList>
              ) : (
                <div className="rounded-2xl bg-surface border border-separator p-4 flex items-center justify-between gap-3">
                  <span className="text-sm text-muted">
                    {t("status_wish")} · {t("library_empty")}
                  </span>
                  <Button type="button" size="sm" variant="tinted" onClick={() => setAddModalOpen(true)}>
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t("playthrough_new")}</span>
                  </Button>
                </div>
              )}
            </section>
          )}

          {/* Quick Notes (game level) */}
          {inLibrary && libraryEntryId && (
            <QuickNotesSection
              libraryEntryId={libraryEntryId}
              gameTitle={game.title}
              initialContent={initialQuickNotes}
            />
          )}

          {/* About the game */}
          {game.summary && (
            <section>
              <SectionHeader>{t("game_about_title")}</SectionHeader>
              <div className="rounded-2xl bg-surface border border-separator p-4">
                <p
                  className={cn(
                    "text-sm leading-relaxed text-muted whitespace-pre-line",
                    !summaryExpanded && isLongSummary && "line-clamp-4"
                  )}
                >
                  {game.summary}
                </p>
                {isLongSummary && (
                  <button
                    type="button"
                    onClick={() => setSummaryExpanded((v) => !v)}
                    className="mt-2 text-xs font-semibold text-primary-text hover:text-white cursor-pointer"
                  >
                    {summaryExpanded ? t("game_read_less") : t("game_read_more")}
                  </button>
                )}
              </div>
            </section>
          )}

          {/* Gallery */}
          <GameGallery officialImages={officialImages} userImages={userImages} />
        </div>

        {/* Right column: Derived Rating, Economy, Technical Specs */}
        <div className="lg:col-span-4 flex flex-col gap-7">
          {inLibrary && (
            <section>
              <SectionHeader>{t("game_rating_title")}</SectionHeader>
              <div className="rounded-2xl bg-surface border border-separator px-4 py-3.5 flex items-center justify-between">
                <StarRatingDisplay
                  value={averageRating}
                  size="md"
                  showValue
                  emptyLabel={t("game_rating_empty")}
                />
                {averageRating !== null && (
                  <span className="font-mono text-xs text-muted">/ 5</span>
                )}
              </div>
            </section>
          )}

          {inLibrary && (
            <section>
              <SectionHeader>{t("ownership_label")}</SectionHeader>
              <div className="rounded-2xl bg-surface border border-separator px-4 py-3">
                <Select
                  size="sm"
                  aria-label={t("ownership_label")}
                  value={ownership ?? ""}
                  disabled={isPending}
                  onChange={(e) => handleOwnershipChange(e.target.value)}
                  className="w-full"
                >
                  <option value="">{t("ownership_none")}</option>
                  {OWNERSHIP_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {t(opt.i18nKey)}
                    </option>
                  ))}
                </Select>
              </div>
            </section>
          )}

          {inLibrary && <EconomySection items={economyItems} />}

          <section>
            <SectionHeader>{t("game_specs_title")}</SectionHeader>
            <InsetList>
              {game.formattedReleaseDate && (
                <InsetRow label={t("spec_release")} value={game.formattedReleaseDate} />
              )}
              {game.developers.length > 0 && (
                <InsetRow label={t("spec_developer")} value={game.developers.join(", ")} />
              )}
              {game.publishers.length > 0 && (
                <InsetRow label={t("spec_publisher")} value={game.publishers.join(", ")} />
              )}
              {game.genres.length > 0 && (
                <InsetRow label={t("spec_genres")} value={game.genres.join(", ")} />
              )}
              {game.gameModes.length > 0 && (
                <InsetRow label={t("spec_modes")} value={game.gameModes.join(", ")} />
              )}
              {game.platforms.length > 0 && (
                <InsetRow label={t("spec_platforms")} value={game.platforms.join(", ")} />
              )}
            </InsetList>
          </section>
        </div>
      </div>

      {/* Add game / New playthrough modal */}
      <AddToLibraryModal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        gameId={game.id}
        gameTitle={game.title}
        releaseYear={game.releaseYear}
        mode={inLibrary ? "new-playthrough" : "add"}
        customPlatforms={customPlatforms}
        companionSuggestions={companionSuggestions}
        stores={stores}
        plans={plans}
      />

      {/* Playthrough Modal */}
      {selectedPlaythrough && (
        <PlaythroughModal
          key={selectedPlaythrough.id}
          open
          onClose={() => setSelectedPlaythroughId(null)}
          gameId={game.id}
          gameTitle={game.title}
          playthrough={selectedPlaythrough}
          customPlatforms={customPlatforms}
          companionSuggestions={companionSuggestions}
          stores={stores}
          plans={plans}
        />
      )}
    </div>
  )
}
