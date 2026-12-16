"use client"

import { useDeferredValue, useMemo, useState } from "react"
import Link from "next/link"
import {
  ArrowRight,
  ArrowUpDown,
  Heart,
  Layers,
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
  LIBRARY_STATUS_META,
  OWNERSHIP_I18N_KEY,
  OWNERSHIP_ORDER,
  STATUS_ORDER,
  getEffectiveStatus,
  getPrimaryPlaythrough,
  sortAlphabetically,
  type LibraryStatusKey,
} from "@/lib/game-utils"
import {
  ALL,
  ANY_PLAN,
  DEFAULT_FILTERS,
  countExtraFilters,
  entryRating,
  filterAndSort,
  groupEntries,
  hasActiveFilters,
  type GroupByOption,
  type LibraryEntryWithDetails,
  type LibraryFilters,
  type LibraryGroup,
  type SortOption,
} from "@/lib/library-filter"
import { Button, buttonVariants } from "@/components/ui/Button"
import { FilterDropdown, type FilterOption } from "@/components/ui/FilterDropdown"
import { GameCard } from "@/components/ui/GameCard"
import { EmptyState } from "@/components/ui/PageShell"
import { SectionHeader } from "@/components/ui/SectionHeader"
import { SegmentedControl } from "@/components/ui/SegmentedControl"
import { StarRatingDisplay } from "@/components/ui/StarRatingDisplay"
import { cn } from "@/components/ui/GlassPanel"

interface LibraryFilterProps {
  entries: LibraryEntryWithDetails[]
  initialStatus?: LibraryStatusKey | typeof ALL
  initialPlatform?: string
  initialFavoritesOnly?: boolean
}

export function LibraryFilter({
  entries,
  initialStatus = ALL,
  initialPlatform = ALL,
  initialFavoritesOnly = false,
}: LibraryFilterProps) {
  const { t } = useLanguage()

  const [prevInitial, setPrevInitial] = useState({
    status: initialStatus,
    platform: initialPlatform,
    fav: initialFavoritesOnly,
  })
  const [filters, setFilters] = useState<LibraryFilters>({
    ...DEFAULT_FILTERS,
    status: initialStatus,
    platform: initialPlatform,
    favoritesOnly: initialFavoritesOnly,
  })

  if (
    initialStatus !== prevInitial.status ||
    initialPlatform !== prevInitial.platform ||
    initialFavoritesOnly !== prevInitial.fav
  ) {
    setPrevInitial({ status: initialStatus, platform: initialPlatform, fav: initialFavoritesOnly })
    setFilters((f) => ({
      ...f,
      status: initialStatus,
      platform: initialPlatform,
      favoritesOnly: initialFavoritesOnly,
    }))
  }

  const [viewMode, setViewMode] = useState<"poster" | "list">("poster")
  const [moreFiltersOpen, setMoreFiltersOpen] = useState(false)
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false)

  const deferredQuery = useDeferredValue(filters.query)
  const activeFilters = useMemo(
    () => ({ ...filters, query: deferredQuery }),
    [filters, deferredQuery]
  )

  const availablePlatforms = useMemo(() => {
    const set = new Set<string>()
    entries.forEach((e) => e.playthroughs.forEach((p) => p.platform && set.add(p.platform)))
    return sortAlphabetically(Array.from(set))
  }, [entries])

  const availableStores = useMemo(() => {
    const set = new Set<string>()
    entries.forEach((e) =>
      e.playthroughs.forEach((p) => {
        if (p.purchaseStore?.name) set.add(p.purchaseStore.name)
        if (p.saleStore?.name) set.add(p.saleStore.name)
      })
    )
    return sortAlphabetically(Array.from(set))
  }, [entries])

  const hasAnyPlan = useMemo(
    () => entries.some((e) => e.playthroughs.some((p) => p.includedInPlan)),
    [entries]
  )

  const availablePlans = useMemo(() => {
    const set = new Set<string>()
    entries.forEach((e) =>
      e.playthroughs.forEach((p) => {
        if (p.includedInPlan && p.plan?.name) set.add(p.plan.name)
      })
    )
    return sortAlphabetically(Array.from(set))
  }, [entries])

  const availableOwnerships = useMemo(() => {
    const set = new Set<OwnershipStatus>()
    entries.forEach((e) => {
      if (e.ownership) set.add(e.ownership)
    })
    return OWNERSHIP_ORDER.filter((o) => set.has(o))
  }, [entries])

  const statusOptions = useMemo<FilterOption<LibraryStatusKey | typeof ALL>[]>(
    () => [
      { value: ALL, label: t("filter_all") },
      ...STATUS_ORDER.map((s) => ({
        value: s,
        label: t(LIBRARY_STATUS_META[s].i18nKey),
        dot: LIBRARY_STATUS_META[s].dot,
        sub: Boolean(LIBRARY_STATUS_META[s].parent),
      })),
    ],
    [t]
  )

  const platformOptions = useMemo<FilterOption[]>(
    () => [
      { value: ALL, label: t("filter_all_platforms") },
      ...availablePlatforms.map((p) => ({ value: p, label: p })),
    ],
    [availablePlatforms, t]
  )

  const storeOptions = useMemo<FilterOption[]>(
    () => [
      { value: ALL, label: t("filter_all_stores") },
      ...availableStores.map((s) => ({ value: s, label: s })),
    ],
    [availableStores, t]
  )

  const ownershipOptions = useMemo<FilterOption<OwnershipStatus | typeof ALL>[]>(
    () => [
      { value: ALL, label: t("filter_all_ownership") },
      ...availableOwnerships.map((o) => ({ value: o, label: t(OWNERSHIP_I18N_KEY[o]) })),
    ],
    [availableOwnerships, t]
  )

  const planOptions = useMemo<FilterOption[]>(
    () => [
      { value: ALL, label: t("filter_all_plans") },
      ...(hasAnyPlan ? [{ value: ANY_PLAN, label: t("filter_any_plan") }] : []),
      ...availablePlans.map((p) => ({ value: p, label: p })),
    ],
    [availablePlans, hasAnyPlan, t]
  )

  const sortOptions = useMemo<FilterOption<SortOption>[]>(
    () => [
      { value: "updated_desc", label: t("sort_updated_desc") },
      { value: "title_asc", label: t("sort_title") },
      { value: "title_desc", label: t("sort_title_desc") },
      { value: "rating_desc", label: t("sort_rating") },
      { value: "igdb_desc", label: t("sort_igdb_rating") },
      { value: "release_desc", label: t("sort_year_desc") },
      { value: "release_asc", label: t("sort_year_asc") },
      { value: "price_desc", label: t("sort_price_desc") },
      { value: "price_asc", label: t("sort_price_asc") },
    ],
    [t]
  )

  const groupOptions = useMemo<FilterOption<GroupByOption>[]>(
    () => [
      { value: "none", label: t("group_none") },
      { value: "my_rating", label: t("group_my_rating") },
      { value: "igdb_rating", label: t("group_igdb_rating") },
      { value: "platform", label: t("platform_label") },
      { value: "year_played", label: t("group_year_played") },
    ],
    [t]
  )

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
          className={buttonVariants({ variant: "primary", size: "sm", className: "hidden sm:inline-flex" })}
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
          <FilterDropdown
            label={t("filter_status")}
            value={filters.status}
            allValue={ALL}
            options={statusOptions}
            onChange={(status) => setFilters((f) => ({ ...f, status }))}
          />
          {availablePlatforms.length > 0 && (
            <FilterDropdown
              label={t("platform_label")}
              value={filters.platform}
              allValue={ALL}
              options={platformOptions}
              onChange={(platform) => setFilters((f) => ({ ...f, platform }))}
            />
          )}
          <button
            type="button"
            onClick={() => setFilters((f) => ({ ...f, favoritesOnly: !f.favoritesOnly }))}
            aria-pressed={filters.favoritesOnly}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-[10px] px-3 min-h-[36px] text-[13px] font-semibold cursor-pointer transition-colors",
              filters.favoritesOnly
                ? "bg-danger/15 text-[#ff7d75]"
                : "bg-fill-tertiary text-foreground"
            )}
          >
            <Heart className={cn("w-3.5 h-3.5", filters.favoritesOnly && "fill-current")} aria-hidden="true" />
            <span>{t("favorites")}</span>
          </button>
          {availableStores.length > 0 && (
            <FilterDropdown
              label={t("store_label")}
              value={filters.store}
              allValue={ALL}
              options={storeOptions}
              onChange={(store) => setFilters((f) => ({ ...f, store }))}
            />
          )}
          {(hasAnyPlan || availablePlans.length > 0) && (
            <FilterDropdown
              label={t("filter_plan")}
              value={filters.plan}
              allValue={ALL}
              options={planOptions}
              onChange={(plan) => setFilters((f) => ({ ...f, plan }))}
            />
          )}
          {availableOwnerships.length > 0 && (
            <FilterDropdown
              label={t("ownership_label")}
              value={filters.ownership}
              allValue={ALL}
              options={ownershipOptions}
              onChange={(ownership) => setFilters((f) => ({ ...f, ownership }))}
            />
          )}
          <button
            type="button"
            onClick={() => setFilters((f) => ({ ...f, onlyWithPrice: !f.onlyWithPrice }))}
            aria-pressed={filters.onlyWithPrice}
            className={cn(
              "inline-flex items-center rounded-[10px] px-3 min-h-[36px] text-[13px] font-semibold cursor-pointer transition-colors",
              filters.onlyWithPrice
                ? "bg-primary-tint text-primary-text"
                : "bg-fill-tertiary text-foreground"
            )}
          >
            {t("filter_only_with_price")}
          </button>
          <FilterDropdown
            label={t("group_label")}
            value={filters.groupBy}
            allValue="none"
            options={groupOptions}
            icon={<Layers className="w-3.5 h-3.5 opacity-80" aria-hidden="true" />}
            onChange={(groupBy) => setFilters((f) => ({ ...f, groupBy }))}
          />
          <FilterDropdown
            label={t("sort_label")}
            value={filters.sortBy}
            options={sortOptions}
            icon={<ArrowUpDown className="w-3.5 h-3.5 opacity-80" aria-hidden="true" />}
            onChange={(sortBy) => setFilters((f) => ({ ...f, sortBy }))}
          />
          {filtersDirty && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 rounded-[10px] px-3 min-h-[36px] text-[13px] font-semibold text-muted hover:text-foreground cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t("clear_filters")}</span>
            </button>
          )}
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

          <FilterDropdown
            label={t("filter_status")}
            value={filters.status}
            allValue={ALL}
            options={statusOptions}
            onChange={(status) => setFilters((f) => ({ ...f, status }))}
          />

          <button
            type="button"
            onClick={() => setFilters((f) => ({ ...f, favoritesOnly: !f.favoritesOnly }))}
            aria-pressed={filters.favoritesOnly}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-[10px] px-3 min-h-[36px] text-[13px] font-semibold cursor-pointer transition-colors",
              filters.favoritesOnly
                ? "bg-danger/15 text-[#ff7d75]"
                : "bg-fill-tertiary text-foreground hover:bg-fill-secondary"
            )}
          >
            <Heart className={cn("w-3.5 h-3.5", filters.favoritesOnly && "fill-current")} aria-hidden="true" />
            <span>{t("favorites")}</span>
          </button>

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
            {extraCount > 0 && <span className="font-mono text-[11px] tabular-nums">({extraCount})</span>}
          </button>

          <FilterDropdown
            label={t("group_label")}
            value={filters.groupBy}
            allValue="none"
            options={groupOptions}
            icon={<Layers className="w-3.5 h-3.5 opacity-80" aria-hidden="true" />}
            onChange={(groupBy) => setFilters((f) => ({ ...f, groupBy }))}
          />

          <FilterDropdown
            label={t("sort_label")}
            value={filters.sortBy}
            options={sortOptions}
            icon={<ArrowUpDown className="w-3.5 h-3.5 opacity-80" aria-hidden="true" />}
            onChange={(sortBy) => setFilters((f) => ({ ...f, sortBy }))}
          />

          <SegmentedControl
            size="sm"
            ariaLabel="Vista"
            value={viewMode}
            onChange={setViewMode}
            options={[
              {
                value: "poster",
                ariaLabel: t("view_poster"),
                label: <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />,
              },
              {
                value: "list",
                ariaLabel: t("view_list"),
                label: <List className="w-3.5 h-3.5" aria-hidden="true" />,
              },
            ]}
          />
        </div>

        {moreFiltersOpen && (
          <div className="rounded-2xl bg-surface border border-separator px-3.5 py-2.5 flex items-center gap-2.5 flex-wrap">
            {availablePlatforms.length > 0 && (
              <FilterDropdown
                label={t("platform_label")}
                value={filters.platform}
                allValue={ALL}
                options={platformOptions}
                onChange={(platform) => setFilters((f) => ({ ...f, platform }))}
              />
            )}
            {availableStores.length > 0 && (
              <FilterDropdown
                label={t("store_label")}
                value={filters.store}
                allValue={ALL}
                options={storeOptions}
                onChange={(store) => setFilters((f) => ({ ...f, store }))}
              />
            )}
            {(hasAnyPlan || availablePlans.length > 0) && (
              <FilterDropdown
                label={t("filter_plan")}
                value={filters.plan}
                allValue={ALL}
                options={planOptions}
                onChange={(plan) => setFilters((f) => ({ ...f, plan }))}
              />
            )}
            {availableOwnerships.length > 0 && (
              <FilterDropdown
                label={t("ownership_label")}
                value={filters.ownership}
                allValue={ALL}
                options={ownershipOptions}
                onChange={(ownership) => setFilters((f) => ({ ...f, ownership }))}
              />
            )}
            <button
              type="button"
              onClick={() => setFilters((f) => ({ ...f, onlyWithPrice: !f.onlyWithPrice }))}
              aria-pressed={filters.onlyWithPrice}
              className={cn(
                "inline-flex items-center rounded-[10px] px-3 min-h-[36px] text-[13px] font-semibold cursor-pointer transition-colors",
                filters.onlyWithPrice
                  ? "bg-primary-tint text-primary-text"
                  : "bg-fill-tertiary text-foreground hover:bg-fill-secondary"
              )}
            >
              {t("filter_only_with_price")}
            </button>
            {filtersDirty && (
              <button
                type="button"
                onClick={resetFilters}
                className="ml-auto inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-foreground cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t("clear_filters")}</span>
              </button>
            )}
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
                        {group.entries.length === 1 ? t("library_count_one") : t("library_count_many")}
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
