"use client"

import { useState, useMemo, useDeferredValue } from "react"
import Link from "next/link"
import {
  Library,
  Search,
  Euro,
  Layers,
  RotateCcw,
  ArrowUpDown,
  ChevronDown,
  ArrowRight,
  Sparkles,
} from "lucide-react"
import { GlassPanel } from "@/components/ui/GlassPanel"
import { Input } from "@/components/ui/Input"
import { Button, buttonVariants } from "@/components/ui/Button"
import { GameCard } from "@/components/ui/GameCard"
import { EmptyState, PageHeader } from "@/components/ui/PageShell"
import { useLanguage } from "@/contexts/LanguageContext"
import { sortAlphabetically } from "@/lib/game-utils"

type PlaythroughStatus = "PLAYING" | "COMPLETED" | "ABANDONED" | "ON_HOLD"
type FilterTab = PlaythroughStatus | "WISH" | "ALL"
type SortOption =
  | "updated_desc"
  | "title_asc"
  | "title_desc"
  | "rating_desc"
  | "igdb_desc"
  | "release_desc"
  | "release_asc"
  | "price_desc"
  | "price_asc"

export interface LibraryEntryWithDetails {
  id: string
  rating?: number | null
  game: {
    id: string
    title: string
    coverUrl: string | null
    firstReleaseDate?: Date | string | null
    igdbRating?: number | null
  }
  playthroughs: {
    status: PlaythroughStatus
    platform?: string
    purchasePrice?: number | null
    salePrice?: number | null
    purchaseStore?: { name: string } | null
    saleStore?: { name: string } | null
    includedInPlan?: boolean
    plan?: { name: string } | null
  }[]
}

interface LibraryFilterProps {
  entries: LibraryEntryWithDetails[]
  initialStatus?: FilterTab
}

export function LibraryFilter({
  entries,
  initialStatus = "ALL",
}: LibraryFilterProps) {
  const { t } = useLanguage()
  const [prevInitialStatus, setPrevInitialStatus] = useState<FilterTab>(initialStatus)
  const [activeTab, setActiveTab] = useState<FilterTab>(initialStatus)
  if (initialStatus !== prevInitialStatus) {
    setPrevInitialStatus(initialStatus)
    setActiveTab(initialStatus)
  }
  const [searchQuery, setSearchQuery] = useState("")
  const deferredSearchQuery = useDeferredValue(searchQuery)
  const [selectedPlatform, setSelectedPlatform] = useState("ALL")
  const [selectedStore, setSelectedStore] = useState("ALL")
  const [selectedPlan, setSelectedPlan] = useState("ALL")
  const [sortBy, setSortBy] = useState<SortOption>("updated_desc")
  const [onlyWithPrice, setOnlyWithPrice] = useState(false)

  const availablePlatforms = useMemo(() => {
    const set = new Set<string>()
    entries.forEach((e) => {
      e.playthroughs.forEach((p) => {
        if (p.platform) set.add(p.platform)
      })
    })
    return sortAlphabetically(Array.from(set))
  }, [entries])

  const availableStores = useMemo(() => {
    const set = new Set<string>()
    entries.forEach((e) => {
      e.playthroughs.forEach((p) => {
        if (p.purchaseStore?.name) set.add(p.purchaseStore.name)
        if (p.saleStore?.name) set.add(p.saleStore.name)
      })
    })
    return sortAlphabetically(Array.from(set))
  }, [entries])

  const hasAnyPlanEntries = useMemo(
    () => entries.some((e) => e.playthroughs.some((p) => p.includedInPlan)),
    [entries]
  )

  const availablePlans = useMemo(() => {
    const set = new Set<string>()
    entries.forEach((e) => {
      e.playthroughs.forEach((p) => {
        if (p.includedInPlan && p.plan?.name) set.add(p.plan.name)
      })
    })
    return sortAlphabetically(Array.from(set))
  }, [entries])

  const counts = useMemo(() => {
    const total = entries.length
    const playing = entries.filter((e) => e.playthroughs.some((p) => p.status === "PLAYING")).length
    const completed = entries.filter((e) => e.playthroughs.some((p) => p.status === "COMPLETED")).length
    const onHold = entries.filter((e) => e.playthroughs.some((p) => p.status === "ON_HOLD")).length
    const abandoned = entries.filter((e) => e.playthroughs.some((p) => p.status === "ABANDONED")).length
    const wish = entries.filter((e) => e.playthroughs.length === 0).length

    return { total, playing, completed, onHold, abandoned, wish }
  }, [entries])

  const tabs: { id: FilterTab; label: string; count: number; dot?: string }[] = [
    { id: "ALL", label: t("filter_all"), count: counts.total },
    { id: "PLAYING", label: t("filter_playing"), count: counts.playing, dot: "bg-sky-400" },
    { id: "COMPLETED", label: t("filter_completed"), count: counts.completed, dot: "bg-emerald-400" },
    { id: "ON_HOLD", label: t("filter_on_hold"), count: counts.onHold, dot: "bg-amber-400" },
    { id: "WISH", label: t("filter_wish"), count: counts.wish, dot: "bg-purple-400" },
    { id: "ABANDONED", label: t("filter_abandoned"), count: counts.abandoned, dot: "bg-rose-400" },
  ]

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    selectedPlatform !== "ALL" ||
    selectedStore !== "ALL" ||
    selectedPlan !== "ALL" ||
    onlyWithPrice ||
    sortBy !== "updated_desc"

  const handleResetFilters = () => {
    setSearchQuery("")
    setSelectedPlatform("ALL")
    setSelectedStore("ALL")
    setSelectedPlan("ALL")
    setSortBy("updated_desc")
    setOnlyWithPrice(false)
  }

  const releaseTimestamps = useMemo(() => {
    const map = new Map<string, number>()
    for (const entry of entries) {
      if (entry.game.firstReleaseDate) {
        const ts =
          entry.game.firstReleaseDate instanceof Date
            ? entry.game.firstReleaseDate.getTime()
            : Date.parse(entry.game.firstReleaseDate)
        map.set(entry.game.id, ts)
      }
    }
    return map
  }, [entries])

  const filteredAndSortedEntries = useMemo(() => {
    const normalizedQuery = deferredSearchQuery.toLowerCase().trim()
    const result = entries.filter((entry) => {
      if (normalizedQuery !== "") {
        if (!entry.game.title.toLowerCase().includes(normalizedQuery)) {
          return false
        }
      }

      if (activeTab === "WISH") {
        if (entry.playthroughs.length !== 0) return false
      } else if (activeTab !== "ALL") {
        if (!entry.playthroughs.some((p) => p.status === activeTab)) return false
      }

      if (selectedPlatform !== "ALL") {
        const hasPlatform = entry.playthroughs.some((p) => p.platform === selectedPlatform)
        if (!hasPlatform) return false
      }

      if (selectedStore !== "ALL") {
        const hasStore = entry.playthroughs.some(
          (p) => p.purchaseStore?.name === selectedStore || p.saleStore?.name === selectedStore
        )
        if (!hasStore) return false
      }

      if (selectedPlan === "ANY_PLAN") {
        const hasPlan = entry.playthroughs.some((p) => p.includedInPlan)
        if (!hasPlan) return false
      } else if (selectedPlan !== "ALL") {
        const hasPlan = entry.playthroughs.some(
          (p) => p.includedInPlan && p.plan?.name === selectedPlan
        )
        if (!hasPlan) return false
      }

      if (onlyWithPrice) {
        const hasPrice = entry.playthroughs.some(
          (p) => p.purchasePrice != null || p.salePrice != null
        )
        if (!hasPrice) return false
      }

      return true
    })

    result.sort((a, b) => {
      switch (sortBy) {
        case "title_asc":
          return a.game.title.localeCompare(b.game.title)
        case "title_desc":
          return b.game.title.localeCompare(a.game.title)
        case "rating_desc": {
          const rA = a.rating ?? -1
          const rB = b.rating ?? -1
          return rB - rA
        }
        case "igdb_desc": {
          const rA = a.game.igdbRating ?? -1
          const rB = b.game.igdbRating ?? -1
          return rB - rA
        }
        case "release_desc": {
          const dA = releaseTimestamps.get(a.game.id) ?? -Infinity
          const dB = releaseTimestamps.get(b.game.id) ?? -Infinity
          return dA === dB ? 0 : dB - dA
        }
        case "release_asc": {
          const dA = releaseTimestamps.get(a.game.id) ?? Infinity
          const dB = releaseTimestamps.get(b.game.id) ?? Infinity
          return dA === dB ? 0 : dA - dB
        }
        case "price_desc": {
          const pA = Math.max(...a.playthroughs.map((p) => p.purchasePrice ?? -1), -1)
          const pB = Math.max(...b.playthroughs.map((p) => p.purchasePrice ?? -1), -1)
          return pB - pA
        }
        case "price_asc": {
          const pA = Math.min(
            ...a.playthroughs.filter((p) => p.purchasePrice != null).map((p) => p.purchasePrice!),
            Infinity
          )
          const pB = Math.min(
            ...b.playthroughs.filter((p) => p.purchasePrice != null).map((p) => p.purchasePrice!),
            Infinity
          )
          return pA === pB ? 0 : pA - pB
        }
        case "updated_desc":
        default:
          return 0
      }
    })

    return result
  }, [entries, activeTab, deferredSearchQuery, selectedPlatform, selectedStore, selectedPlan, onlyWithPrice, sortBy, releaseTimestamps])

  return (
    <div className="w-full flex flex-col gap-6">
      {/* Header and In-Library Search */}
      <PageHeader
        icon={<Library className="w-5 h-5" aria-hidden="true" />}
        title={t("library")}
        description={t("library_desc")}
        badge={
          <span className="text-xs font-mono text-purple-200 bg-primary/15 border border-primary/30 px-2.5 py-0.5 rounded-full tabular-nums">
            {entries.length} {entries.length === 1 ? t("game_singular") : t("game_plural")}
          </span>
        }
        actions={
          <div className="w-full sm:w-72">
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t("library_search")}
              aria-label={t("library_search")}
              icon={<Search className="w-4 h-4" aria-hidden="true" />}
            />
          </div>
        }
      />

      {/* Status Filter Tabs */}
      <div
        role="tablist"
        aria-label="Filtrar por estado"
        className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide border-b border-white/[0.08]"
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2 rounded-xl font-sans text-xs sm:text-sm whitespace-nowrap transition-all flex items-center gap-2 cursor-pointer border ${
                isActive
                  ? "bg-gradient-to-b from-purple-500 to-purple-700 text-white border-purple-400/40 shadow-[0_4px_18px_-2px_rgba(168,85,247,0.5)] font-medium"
                  : "bg-white/[0.03] text-zinc-400 border-white/[0.06] hover:bg-white/[0.08] hover:text-zinc-100"
              }`}
            >
              {tab.dot && <span className={`w-1.5 h-1.5 rounded-full ${isActive ? "bg-white" : tab.dot}`} />}
              <span>{tab.label}</span>
              <span
                className={`text-[11px] px-1.5 py-0.2 rounded-md font-mono tabular-nums ${
                  isActive ? "bg-black/25 text-purple-100" : "bg-black/30 text-zinc-500"
                }`}
              >
                {tab.count}
              </span>
            </button>
          )
        })}
      </div>

      {/* Filter and Sorting Toolbar */}
      <GlassPanel variant="subtle" className="p-3 rounded-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            {availablePlatforms.length > 0 && (
              <div className="relative">
                <select
                  value={selectedPlatform}
                  onChange={(e) => setSelectedPlatform(e.target.value)}
                  aria-label="Filtrar por plataforma"
                  className="appearance-none rounded-xl border border-white/10 bg-[#0b0b12]/85 pl-3 pr-8 py-2 text-xs text-zinc-200 outline-none focus:border-primary/60 font-sans cursor-pointer hover:border-white/20 transition-colors"
                >
                  <option value="ALL">{t("filter_all_platforms") || "Todas as plataformas"}</option>
                  {availablePlatforms.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  aria-hidden="true"
                  className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-zinc-400"
                />
              </div>
            )}

            {availableStores.length > 0 && (
              <div className="relative">
                <select
                  value={selectedStore}
                  onChange={(e) => setSelectedStore(e.target.value)}
                  aria-label="Filtrar por tenda"
                  className="appearance-none rounded-xl border border-white/10 bg-[#0b0b12]/85 pl-3 pr-8 py-2 text-xs text-zinc-200 outline-none focus:border-primary/60 font-sans cursor-pointer hover:border-white/20 transition-colors"
                >
                  <option value="ALL">{t("filter_all_stores") || "Todas as tendas"}</option>
                  {availableStores.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  aria-hidden="true"
                  className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-zinc-400"
                />
              </div>
            )}

            {hasAnyPlanEntries && (
              <div className="relative">
                <select
                  value={selectedPlan}
                  onChange={(e) => setSelectedPlan(e.target.value)}
                  aria-label="Filtrar por plan"
                  className="appearance-none rounded-xl border border-white/10 bg-[#0b0b12]/85 pl-3 pr-8 py-2 text-xs text-zinc-200 outline-none focus:border-primary/60 font-sans cursor-pointer hover:border-white/20 transition-colors"
                >
                  <option value="ALL">{t("filter_all_plans") || "Todos os plans"}</option>
                  <option value="ANY_PLAN">{t("filter_any_plan") || "Calquera plan"}</option>
                  {availablePlans.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  aria-hidden="true"
                  className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-zinc-400"
                />
              </div>
            )}

            <button
              type="button"
              onClick={() => setOnlyWithPrice(!onlyWithPrice)}
              aria-pressed={onlyWithPrice}
              className={`px-3 py-2 rounded-xl text-xs font-sans border transition-all flex items-center gap-1.5 cursor-pointer ${
                onlyWithPrice
                  ? "bg-amber-500/15 text-amber-200 border-amber-400/40 shadow-[0_0_12px_rgba(245,158,11,0.18)]"
                  : "bg-white/[0.03] text-zinc-400 border-white/10 hover:text-white hover:bg-white/[0.08]"
              }`}
            >
              <Euro className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t("filter_only_with_price") || "Só con prezo"}</span>
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="text-xs text-zinc-400 hover:text-rose-300 transition-colors px-2.5 py-1.5 rounded-lg hover:bg-rose-500/10 flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t("clear_filters")}</span>
              </button>
            )}
          </div>

          {/* Sort Select */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-zinc-400 font-sans hidden sm:inline-flex items-center gap-1">
              <ArrowUpDown className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t("sort_by")}:</span>
            </span>
            <div className="relative">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label={t("sort_by")}
                className="appearance-none rounded-xl border border-white/10 bg-[#0b0b12]/85 pl-3 pr-8 py-2 text-xs text-zinc-200 focus:outline-2 focus:outline-transparent focus:border-primary/60 font-sans cursor-pointer hover:border-white/20 transition-colors"
              >
                <option value="updated_desc">{t("sort_updated_desc")}</option>
                <option value="title_asc">{t("sort_title")}</option>
                <option value="title_desc">{t("sort_title_desc")}</option>
                <option value="rating_desc">{t("sort_rating")}</option>
                <option value="igdb_desc">{t("sort_igdb_rating")}</option>
                <option value="release_desc">{t("sort_year_desc")}</option>
                <option value="release_asc">{t("sort_year_asc")}</option>
                <option value="price_desc">{t("sort_price_desc")}</option>
                <option value="price_asc">{t("sort_price_asc")}</option>
              </select>
              <ChevronDown
                aria-hidden="true"
                className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-zinc-400"
              />
            </div>
          </div>
        </div>
      </GlassPanel>

      {/* Games Grid */}
      {filteredAndSortedEntries.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 w-full">
          {filteredAndSortedEntries.map((entry, idx) => {
            const latestPlaythrough = entry.playthroughs[0]
            const status = entry.playthroughs.length === 0 ? "WISH" : latestPlaythrough.status

            return (
              <GameCard
                key={entry.game.id}
                id={entry.game.id}
                title={entry.game.title}
                coverUrl={entry.game.coverUrl}
                firstReleaseDate={entry.game.firstReleaseDate}
                rating={entry.game.igdbRating}
                personalRating={entry.rating}
                status={status}
                showHoverActions
                deferRender={idx >= 10}
                footer={
                  <div className="flex items-center justify-between text-[10px] font-mono">
                    {latestPlaythrough?.platform ? (
                      <span className="text-zinc-400 truncate max-w-[110px]">
                        {latestPlaythrough.platform}
                      </span>
                    ) : (
                      <span className="text-zinc-600">—</span>
                    )}
                    {latestPlaythrough?.includedInPlan && (
                      <span
                        className="inline-flex items-center gap-1 text-purple-300 font-medium ml-auto truncate max-w-[90px]"
                        title={latestPlaythrough.plan?.name || t("included_in_plan_unspecified")}
                      >
                        <Layers className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">
                          {latestPlaythrough.plan?.name || t("included_in_plan_badge")}
                        </span>
                      </span>
                    )}
                    {!latestPlaythrough?.includedInPlan && latestPlaythrough?.purchasePrice != null && (
                      <span
                        className="text-rose-300 font-semibold ml-auto tabular-nums"
                        title={latestPlaythrough.purchaseStore?.name}
                      >
                        {latestPlaythrough.purchasePrice.toFixed(0)}€
                      </span>
                    )}
                    {!latestPlaythrough?.includedInPlan &&
                      latestPlaythrough?.purchasePrice == null &&
                      latestPlaythrough?.salePrice != null && (
                        <span
                          className="text-emerald-300 font-semibold ml-auto tabular-nums"
                          title={latestPlaythrough.saleStore?.name}
                        >
                          +{latestPlaythrough.salePrice.toFixed(0)}€
                        </span>
                      )}
                  </div>
                }
              />
            )
          })}
        </div>
      ) : (
        <EmptyState
          icon={<Sparkles className="w-6 h-6" aria-hidden="true" />}
          title={hasActiveFilters ? t("library_filter_empty") : t("library_empty")}
          description={
            hasActiveFilters
              ? t("filter_type_empty")
              : t("library_desc")
          }
          action={
            hasActiveFilters ? (
              <Button type="button" variant="glass" size="sm" onClick={handleResetFilters}>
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
