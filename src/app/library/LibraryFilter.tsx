"use client"

import { useDeferredValue, useMemo, useState } from "react"
import Link from "next/link"
import {
  ArrowRight,
  LayoutGrid,
  List,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react"
import { useLanguage } from "@/contexts/LanguageContext"
import type { OwnershipStatus } from "@generated/prisma/enums"
import {
  OWNERSHIP_ORDER,
  deriveEffectiveOwnership,
  getEffectiveStatus,
  getPrimaryPlaythrough,
  sortAlphabetically,
} from "@/lib/game-utils"
import {
  ALL,
  DEFAULT_FILTERS,
  DEFAULT_LIBRARY_VIEW,
  areLibraryViewsEqual,
  countExtraFilters,
  entryRating,
  filterAndSort,
  groupEntries,
  hasActiveFilters,
  type DefaultLibraryView,
  type LibraryEntryWithDetails,
  type LibraryFilters,
  type LibraryGroup,
} from "@/lib/library-filter"
import { Button, buttonVariants } from "@/components/ui/Button"
import { GameCard } from "@/components/ui/GameCard"
import { EmptyState } from "@/components/ui/PageShell"
import { SectionHeader } from "@/components/ui/SectionHeader"
import { StarRatingDisplay } from "@/components/ui/StarRatingDisplay"
import { cn } from "@/components/ui/GlassPanel"
import {
  LibraryFilterControls,
  type LibraryFilterOptionLists,
} from "@/components/library/LibraryFilterControls"

interface LibraryFilterProps {
  entries: LibraryEntryWithDetails[]
  initialView?: DefaultLibraryView
}

function viewToFilters(view: DefaultLibraryView, query = ""): LibraryFilters {
  return {
    query,
    status: view.status,
    platform: view.platform,
    store: view.store,
    plan: view.plan,
    ownership: view.ownership,
    favoritesOnly: view.favoritesOnly,
    onlyWithPrice: view.onlyWithPrice,
    sortBy: view.sortBy,
    groupBy: view.groupBy,
  }
}

export function LibraryFilter({
  entries,
  initialView = DEFAULT_LIBRARY_VIEW,
}: LibraryFilterProps) {
  const { t } = useLanguage()

  const [prevInitialView, setPrevInitialView] = useState<DefaultLibraryView>(initialView)
  const [filters, setFilters] = useState<LibraryFilters>(() => viewToFilters(initialView))
  const [viewMode, setViewMode] = useState<DefaultLibraryView["viewMode"]>(initialView.viewMode)

  if (!areLibraryViewsEqual(initialView, prevInitialView)) {
    setPrevInitialView(initialView)
    setFilters((f) => viewToFilters(initialView, f.query))
    setViewMode(initialView.viewMode)
  }

  const [moreFiltersOpen, setMoreFiltersOpen] = useState(false)
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false)

  const deferredQuery = useDeferredValue(filters.query)
  const activeFilters = useMemo(
    () => ({ ...filters, query: deferredQuery }),
    [filters, deferredQuery]
  )

  const filterOptions = useMemo<LibraryFilterOptionLists>(() => {
    const platforms = new Set<string>()
    const stores = new Set<string>()
    const plans = new Set<string>()
    const ownerships = new Set<OwnershipStatus>()
    let hasAnyPlan = false

    for (const e of entries) {
      const effectiveOwnership = deriveEffectiveOwnership(e.playthroughs, e.ownership)
      if (effectiveOwnership) ownerships.add(effectiveOwnership)
      for (const p of e.playthroughs) {
        if (p.platform) platforms.add(p.platform)
        if (p.purchaseStore?.name) stores.add(p.purchaseStore.name)
        if (p.saleStore?.name) stores.add(p.saleStore.name)
        if (p.includedInPlan) {
          hasAnyPlan = true
          if (p.plan?.name) plans.add(p.plan.name)
        }
      }
    }

    return {
      platforms: sortAlphabetically(Array.from(platforms)),
      stores: sortAlphabetically(Array.from(stores)),
      plans: sortAlphabetically(Array.from(plans)),
      hasAnyPlan,
      ownerships: OWNERSHIP_ORDER.filter((o) => ownerships.has(o)),
    }
  }, [entries])

  const controlValue = useMemo<DefaultLibraryView>(
    () => ({
      status: filters.status,
      platform: filters.platform,
      store: filters.store,
      plan: filters.plan,
      ownership: filters.ownership,
      favoritesOnly: filters.favoritesOnly,
      onlyWithPrice: filters.onlyWithPrice,
      sortBy: filters.sortBy,
      groupBy: filters.groupBy,
      viewMode,
    }),
    [filters, viewMode]
  )

  const handleControlChange = (patch: Partial<DefaultLibraryView>) => {
    const { viewMode: nextViewMode, ...filterPatch } = patch
    if (nextViewMode !== undefined) {
      setViewMode(nextViewMode)
    }
    if (Object.keys(filterPatch).length > 0) {
      setFilters((f) => ({ ...f, ...filterPatch }))
    }
  }

  const filteredEntries = useMemo(
    () => filterAndSort(entries, activeFilters),
    [entries, activeFilters]
  )

  const groupedEntries = useMemo(
    () =>
      activeFilters.groupBy === "none"
        ? null
        : groupEntries(filteredEntries, activeFilters.groupBy, {
            platformFilter: activeFilters.platform,
          }),
    [filteredEntries, activeFilters.groupBy, activeFilters.platform]
  )

  const extraCount = countExtraFilters(filters)
  const mobileActiveCount =
    extraCount +
    (filters.status !== ALL ? 1 : 0) +
    (filters.favoritesOnly ? 1 : 0) +
    (filters.groupBy !== "none" ? 1 : 0) +
    (filters.sortBy !== "updated_desc" ? 1 : 0)
  const filtersDirty = hasActiveFilters(filters)

  const resetFilters = () => setFilters(DEFAULT_FILTERS)

  const renderGroupTitle = (group: LibraryGroup) => {
    if (group.kind === "empty") {
      switch (activeFilters.groupBy) {
        case "my_rating":
          return t("game_rating_empty")
        case "igdb_rating":
          return t("group_no_igdb_rating")
        case "platform":
          return t("group_no_platform")
        case "year_played":
          return t("group_no_year")
        default:
          return ""
      }
    }
    if (group.kind === "my_rating" && group.numericValue != null) {
      return (
        <span className="inline-flex items-center gap-2">
          <StarRatingDisplay value={group.numericValue} size="xs" />
          <span>
            {group.numericValue}{" "}
            {group.numericValue === 1 ? t("star_rating_singular") : t("star_rating_plural")}
          </span>
        </span>
      )
    }
    if (group.kind === "igdb_rating") {
      return `IGDB ${group.label}`
    }
    return group.label ?? ""
  }

  const gridClassName =
    viewMode === "poster"
      ? "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 w-full"
      : "flex flex-col gap-2.5 w-full"

  const renderCard = (
    entry: LibraryEntryWithDetails,
    cardIndex: number,
    group?: LibraryGroup,
    enableCoverTransition = true
  ) => {
    const primary = getPrimaryPlaythrough(entry.playthroughs)
    const relevant =
      group?.kind === "platform" && group.label
        ? getPrimaryPlaythrough(
            entry.playthroughs.filter((p) => p.platform?.trim() === group.label)
          ) ?? primary
        : primary
    const platformLabel =
      group?.kind === "platform" && group.label ? group.label : relevant?.platform ?? null
    return (
      <GameCard
        key={group ? `${group.key}-${entry.game.id}` : entry.game.id}
        id={entry.game.id}
        title={entry.game.title}
        coverUrl={entry.game.coverUrl}
        layout={viewMode}
        firstReleaseDate={entry.game.firstReleaseDate}
        rating={entry.game.igdbRating}
        personalRating={entryRating(entry)}
        status={getEffectiveStatus(entry.playthroughs)}
        isFavorite={entry.isFavorite}
        platform={platformLabel}
        planName={relevant?.includedInPlan ? relevant.plan?.name ?? null : null}
        deferRender={cardIndex >= 12}
        enableCoverTransition={enableCoverTransition}
      />
    )
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <header className="flex items-center justify-between gap-4">
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
          {t("library")}
        </h1>
        <Link
          href="/search"
          className={buttonVariants({
            variant: "primary",
            size: "sm",
            className: "hidden sm:inline-flex",
          })}
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>{t("add_game")}</span>
        </Link>
      </header>

      {/* Mobile: 1 compact row (Search + Filters button + Grid/List switch) */}
      <div className="flex md:hidden items-center gap-2">
        <div className="flex-1 min-w-0 flex items-center gap-2 h-9 px-3 rounded-[10px] bg-surface-grouped border border-separator focus-within:border-primary">
          <Search className="w-4 h-4 text-muted shrink-0" aria-hidden="true" />
          <input
            type="search"
            value={filters.query}
            onChange={(e) => setFilters((f) => ({ ...f, query: e.target.value }))}
            placeholder={t("library_search")}
            aria-label={t("library_search")}
            className="flex-1 min-w-0 bg-transparent text-sm text-foreground placeholder:text-label-tertiary outline-none focus:outline-none focus-visible:outline-none [&::-webkit-search-cancel-button]:hidden"
          />
          {filters.query && (
            <button
              type="button"
              onClick={() => setFilters((f) => ({ ...f, query: "" }))}
              aria-label={t("clear_label")}
              className="text-muted hover:text-foreground cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileDrawerOpen((v) => !v)}
          aria-expanded={mobileDrawerOpen}
          className={cn(
            "inline-flex items-center gap-1.5 h-9 px-3 rounded-[10px] text-[13px] font-semibold shrink-0 cursor-pointer transition-colors",
            mobileActiveCount > 0 || mobileDrawerOpen
              ? "bg-primary-tint text-primary-text"
              : "bg-fill-tertiary text-foreground"
          )}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t("filters")}</span>
          {mobileActiveCount > 0 && (
            <span className="font-mono text-[11px] tabular-nums">({mobileActiveCount})</span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setViewMode((v) => (v === "poster" ? "list" : "poster"))}
          aria-label={viewMode === "poster" ? t("view_list") : t("view_poster")}
          className="inline-flex items-center justify-center w-9 h-9 rounded-[10px] bg-fill-tertiary text-foreground shrink-0 cursor-pointer"
        >
          {viewMode === "poster" ? (
            <List className="w-4 h-4" aria-hidden="true" />
          ) : (
            <LayoutGrid className="w-4 h-4" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Mobile collapsible filters tray */}
      {mobileDrawerOpen && (
        <div className="md:hidden rounded-2xl bg-surface border border-separator p-3 flex flex-wrap items-center gap-2">
          <LibraryFilterControls
            value={controlValue}
            onChange={handleControlChange}
            options={filterOptions}
            sections={["primary", "extra", "display"]}
            showReset={filtersDirty}
            onReset={resetFilters}
          />
        </div>
      )}

      {/* Desktop: clean 1-line toolbar + expandable Máis filtros tray */}
      <div className="hidden md:flex flex-col gap-2.5">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex-1 min-w-[180px] flex items-center gap-2 h-9 px-3 rounded-[10px] bg-surface-grouped border border-separator focus-within:border-primary">
            <Search className="w-3.5 h-3.5 text-muted shrink-0" aria-hidden="true" />
            <input
              type="search"
              value={filters.query}
              onChange={(e) => setFilters((f) => ({ ...f, query: e.target.value }))}
              placeholder={t("library_search")}
              aria-label={t("library_search")}
              className="flex-1 min-w-0 bg-transparent text-[13px] text-foreground placeholder:text-label-tertiary outline-none focus:outline-none focus-visible:outline-none [&::-webkit-search-cancel-button]:hidden"
            />
            {filters.query && (
              <button
                type="button"
                onClick={() => setFilters((f) => ({ ...f, query: "" }))}
                aria-label={t("clear_label")}
                className="text-muted hover:text-foreground cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <LibraryFilterControls
            value={controlValue}
            onChange={handleControlChange}
            options={filterOptions}
            sections={["primary"]}
          />

          <button
            type="button"
            onClick={() => setMoreFiltersOpen((v) => !v)}
            aria-expanded={moreFiltersOpen}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-[10px] px-3 min-h-[36px] text-[13px] font-semibold cursor-pointer transition-colors",
              extraCount > 0 || moreFiltersOpen
                ? "bg-primary-tint text-primary-text"
                : "bg-fill-tertiary text-foreground hover:bg-fill-secondary"
            )}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t("more_filters")}</span>
            {extraCount > 0 && (
              <span className="font-mono text-[11px] tabular-nums">({extraCount})</span>
            )}
          </button>

          <LibraryFilterControls
            value={controlValue}
            onChange={handleControlChange}
            options={filterOptions}
            sections={["display", "viewMode"]}
          />
        </div>

        {moreFiltersOpen && (
          <div className="rounded-2xl bg-surface border border-separator px-3.5 py-2.5 flex items-center gap-2.5 flex-wrap">
            <LibraryFilterControls
              value={controlValue}
              onChange={handleControlChange}
              options={filterOptions}
              sections={["extra"]}
              showReset={filtersDirty}
              onReset={resetFilters}
              resetAlignRight
            />
          </div>
        )}
      </div>

      {/* Results Grid / List */}
      {filteredEntries.length > 0 ? (
        groupedEntries ? (
          <div className="flex flex-col gap-7">
            {(() => {
              let cardIndex = 0
              const seenGameIds = new Set<string>()
              return groupedEntries.map((group) => (
                <section key={group.key}>
                  <SectionHeader
                    action={
                      <span className="font-mono text-[11px] text-label-tertiary tabular-nums">
                        {group.entries.length}{" "}
                        {group.entries.length === 1
                          ? t("library_count_one")
                          : t("library_count_many")}
                      </span>
                    }
                  >
                    {renderGroupTitle(group)}
                  </SectionHeader>
                  <div className={gridClassName}>
                    {group.entries.map((entry) => {
                      const isFirstOccurrence = !seenGameIds.has(entry.game.id)
                      seenGameIds.add(entry.game.id)
                      const currentIdx = cardIndex++
                      return renderCard(entry, currentIdx, group, isFirstOccurrence)
                    })}
                  </div>
                </section>
              ))
            })()}
          </div>
        ) : (
          <div className={gridClassName}>
            {filteredEntries.map((entry, idx) => renderCard(entry, idx))}
          </div>
        )
      ) : (
        <EmptyState
          icon={<Sparkles className="w-6 h-6" aria-hidden="true" />}
          title={filtersDirty ? t("library_filter_empty") : t("library_empty")}
          description={filtersDirty ? t("filter_type_empty") : t("library_desc")}
          action={
            filtersDirty ? (
              <Button type="button" variant="secondary" size="sm" onClick={resetFilters}>
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t("clear_filters")}</span>
              </Button>
            ) : (
              <Link href="/search" className={buttonVariants({ variant: "primary", size: "md" })}>
                <span>{t("library_explore_cta")}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            )
          }
        />
      )}
    </div>
  )
}
