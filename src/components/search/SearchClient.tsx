"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import {
  ArrowUpDown,
  Check,
  Clock,
  Compass,
  Loader2,
  Plus,
  Search,
  Sparkles,
  X,
} from "lucide-react"
import { useLanguage } from "@/contexts/LanguageContext"
import { searchUnified, type SearchGameItem, type UnifiedLibraryHit } from "@/lib/api/games"
import { sortAlphabetically } from "@/lib/game-utils"
import { FilterDropdown, type FilterOption } from "@/components/ui/FilterDropdown"
import { GameCard } from "@/components/ui/GameCard"
import { SectionHeader } from "@/components/ui/SectionHeader"
import { Button } from "@/components/ui/Button"
import { AlertBanner } from "@/components/ui/AlertBanner"
import { EmptyState } from "@/components/ui/PageShell"
import { AddToLibraryModal, type PlanOption, type StoreOption } from "@/components/game/AddToLibraryModal"

type SortOption = "relevance" | "rating_desc" | "release_desc" | "release_asc" | "title_asc"
type TypeOption = "all" | "main" | "dlc" | "remake"

interface ExploreGame {
  id: string
  title: string
  coverUrl: string | null
  firstReleaseDate: Date | string | null
  igdbRating: number | null
}

export type SearchMode = "search" | "explore"

interface SearchClientProps {
  mode?: SearchMode
  initialLibraryIds: string[]
  exploreGames: ExploreGame[]
  customPlatforms: string[]
  companionSuggestions: string[]
  stores: StoreOption[]
  plans: PlanOption[]
}

const DEBOUNCE_MS = 320
const RECENT_KEY = "dex_recent_searches"

function normalizeClientKey(term: string): string {
  return term
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
}

export function SearchClient({
  mode = "search",
  initialLibraryIds,
  exploreGames,
  customPlatforms,
  companionSuggestions,
  stores,
  plans,
}: SearchClientProps) {
  const { t } = useLanguage()
  const router = useRouter()
  const searchParams = useSearchParams()
  const urlQ = searchParams?.get("q") || ""
  const isExplore = mode === "explore"
  const basePath = isExplore ? "/explore" : "/search"

  const [query, setQuery] = useState(urlQ)
  const [typeFilter, setTypeFilter] = useState<TypeOption>("all")
  const [platformFilter, setPlatformFilter] = useState<string>("all")
  const [sortBy, setSortBy] = useState<SortOption>("relevance")
  const [isSearching, setIsSearching] = useState(false)
  const [hasSearched, setHasSearched] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [libraryHits, setLibraryHits] = useState<UnifiedLibraryHit[]>([])
  const [catalogHits, setCatalogHits] = useState<SearchGameItem[]>([])
  const [recentSearches, setRecentSearches] = useState<string[]>([])
  const [prevUrlQ, setPrevUrlQ] = useState(urlQ)
  const libraryIds = useMemo(() => new Set(initialLibraryIds), [initialLibraryIds])
  const [quickAddGame, setQuickAddGame] = useState<{
    id: string
    title: string
    releaseYear: number | null
  } | null>(null)

  if (urlQ !== prevUrlQ) {
    setPrevUrlQ(urlQ)
    if (urlQ.trim().length >= 2) {
      setQuery(urlQ)
    }
  }

  const requestIdRef = useRef(0)
  const lastExecutedKeyRef = useRef("")
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      inputRef.current?.focus()
    })
    return () => cancelAnimationFrame(raf)
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const saved = localStorage.getItem(RECENT_KEY)
        if (saved) setRecentSearches(JSON.parse(saved))
      } catch {
        // ignore
      }
    }, 0)
    return () => clearTimeout(timer)
  }, [])

  const saveRecentSearch = useCallback((term: string) => {
    const trimmed = term.trim()
    if (trimmed.length < 2) return
    setRecentSearches((prev) => {
      const next = [trimmed, ...prev.filter((s) => s.toLowerCase() !== trimmed.toLowerCase())].slice(0, 6)
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(next))
      } catch {
        // ignore
      }
      return next
    })
  }, [])

  const clearRecentSearches = () => {
    setRecentSearches([])
    try {
      localStorage.removeItem(RECENT_KEY)
    } catch {
      // ignore
    }
  }

  const executeSearch = useCallback(
    async (term: string, opts?: { saveRecent?: boolean; force?: boolean }) => {
      const trimmed = term.trim()
      if (trimmed.length < 2) return
      const key = normalizeClientKey(trimmed)
      if (!opts?.force && key === lastExecutedKeyRef.current) return

      if (opts?.saveRecent) saveRecentSearch(trimmed)
      const reqId = ++requestIdRef.current
      lastExecutedKeyRef.current = key
      setIsSearching(true)
      setError(null)

      try {
        const res = await searchUnified(trimmed, { catalogLimit: 60, excludeLibrary: false })
        if (reqId !== requestIdRef.current) return
        if (res.success) {
          setLibraryHits(res.library)
          setCatalogHits(res.catalog)
          setHasSearched(true)
        } else {
          setLibraryHits([])
          setCatalogHits([])
          setError(res.error)
          setHasSearched(true)
        }
      } catch {
        if (reqId !== requestIdRef.current) return
        setError(t("search_error_generic"))
        setHasSearched(true)
      } finally {
        if (reqId === requestIdRef.current) setIsSearching(false)
      }
    },
    [saveRecentSearch, t]
  )

  useEffect(() => {
    if (urlQ.trim().length < 2) return
    const timer = setTimeout(() => {
      void executeSearch(urlQ, { saveRecent: true })
    }, 0)
    return () => clearTimeout(timer)
  }, [urlQ, executeSearch])

  useEffect(() => {
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current)
    const trimmed = query.trim()
    if (trimmed.length < 2) return
    if (normalizeClientKey(trimmed) === lastExecutedKeyRef.current) return

    debounceTimerRef.current = setTimeout(() => {
      void executeSearch(trimmed)
    }, DEBOUNCE_MS)

    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current)
    }
  }, [query, executeSearch])

  const submitSearch = (term: string) => {
    const trimmed = term.trim()
    if (trimmed.length < 2) return
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current)
    setQuery(trimmed)
    setTypeFilter("all")
    setPlatformFilter("all")
    router.replace(`${basePath}?q=${encodeURIComponent(trimmed)}`, { scroll: false })
    void executeSearch(trimmed, { saveRecent: true, force: true })
  }

  const clearSearch = () => {
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current)
    requestIdRef.current += 1
    lastExecutedKeyRef.current = ""
    setQuery("")
    setIsSearching(false)
    setHasSearched(false)
    setError(null)
    setLibraryHits([])
    setCatalogHits([])
    setTypeFilter("all")
    setPlatformFilter("all")
    router.replace(basePath, { scroll: false })
  }

  const availablePlatforms = useMemo(() => {
    const set = new Set<string>()
    catalogHits.forEach((g) => g.platforms.forEach((p) => set.add(p)))
    return sortAlphabetically(Array.from(set))
  }, [catalogHits])

  const filteredCatalog = useMemo(() => {
    const list = catalogHits.filter((g) => {
      if (typeFilter === "main" && g.gameType && g.gameType !== "main") return false
      if (typeFilter === "dlc" && g.gameType !== "dlc") return false
      if (typeFilter === "remake" && g.gameType !== "remake" && g.gameType !== "remaster") return false
      if (platformFilter !== "all" && !g.platforms.includes(platformFilter)) return false
      return true
    })
    return [...list].sort((a, b) => {
      switch (sortBy) {
        case "rating_desc":
          return (b.rating ?? 0) - (a.rating ?? 0)
        case "release_desc":
          return (b.releaseYear ?? -Infinity) - (a.releaseYear ?? -Infinity)
        case "release_asc":
          return (a.releaseYear ?? Infinity) - (b.releaseYear ?? Infinity)
        case "title_asc":
          return a.title.localeCompare(b.title)
        default:
          return b.relevanceScore - a.relevanceScore
      }
    })
  }, [catalogHits, typeFilter, platformFilter, sortBy])

  const typeOptions: FilterOption<TypeOption>[] = [
    { value: "all", label: t("filter_type_all") },
    { value: "main", label: t("game_type_main") },
    { value: "dlc", label: t("game_type_dlc") },
    { value: "remake", label: t("game_type_remake") },
  ]

  const platformOptions = useMemo<FilterOption[]>(
    () => [
      { value: "all", label: t("search_all_platforms") },
      ...availablePlatforms.map((p) => ({ value: p, label: p })),
    ],
    [availablePlatforms, t]
  )

  const sortOptions: FilterOption<SortOption>[] = [
    { value: "relevance", label: t("sort_relevance") },
    { value: "rating_desc", label: t("sort_igdb_rating") },
    { value: "release_desc", label: t("sort_release_desc") },
    { value: "release_asc", label: t("sort_release_asc") },
    { value: "title_asc", label: t("sort_title") },
  ]

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
          {t(isExplore ? "explore" : "search")}
        </h1>
      </header>

      {/* Spotlight Search Bar */}
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault()
          submitSearch(query)
        }}
        className="flex items-center gap-2 rounded-2xl bg-surface border border-separator px-3.5 py-2 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20 transition-all"
      >
        {isSearching ? (
          <Loader2 className="w-5 h-5 animate-spin text-primary-text shrink-0" aria-hidden="true" />
        ) : (
          <Search className="w-5 h-5 text-muted shrink-0" aria-hidden="true" />
        )}
        <input
          id="dex-search-input"
          ref={inputRef}
          type="text"
          inputMode="search"
          enterKeyHint="search"
          value={query}
          onChange={(e) => {
            const val = e.target.value
            setQuery(val)
            if (!val.trim() && (hasSearched || urlQ)) clearSearch()
          }}
          placeholder={t("search_placeholder")}
          aria-label={t("search_placeholder")}
          autoFocus
          className="flex-1 min-w-0 bg-transparent text-base text-foreground placeholder:text-label-tertiary outline-none focus:outline-none focus-visible:outline-none min-h-[36px] [&::-webkit-search-cancel-button]:hidden"
        />
        {query && (
          <button
            type="button"
            onClick={clearSearch}
            aria-label={t("header_search_clear")}
            className="p-1.5 rounded-full text-muted hover:text-foreground hover:bg-fill-tertiary cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </form>

      {/* Compact Filters (when results are visible) */}
      {hasSearched && (libraryHits.length > 0 || catalogHits.length > 0) && (
        <div className="flex items-center gap-2 flex-wrap">
          <FilterDropdown
            label={t("filter_type_label")}
            value={typeFilter}
            allValue="all"
            options={typeOptions}
            onChange={setTypeFilter}
          />
          {availablePlatforms.length > 0 && (
            <FilterDropdown
              label={t("platform_label")}
              value={platformFilter}
              allValue="all"
              options={platformOptions}
              onChange={setPlatformFilter}
            />
          )}
          <FilterDropdown
            label={t("sort_label")}
            value={sortBy}
            options={sortOptions}
            icon={<ArrowUpDown className="w-3.5 h-3.5 opacity-80" aria-hidden="true" />}
            onChange={setSortBy}
          />
          <span className="ml-auto font-mono text-xs text-muted tabular-nums">
            {filteredCatalog.length} {t("results_count")}
          </span>
        </div>
      )}

      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      {/* Initial empty state: Recent Searches + Explore */}
      {!hasSearched && !isSearching && (
        <div className="flex flex-col gap-7">
          {recentSearches.length > 0 && (
            <section>
              <SectionHeader
                action={
                  <button
                    type="button"
                    onClick={clearRecentSearches}
                    className="text-xs font-medium text-muted hover:text-foreground cursor-pointer"
                  >
                    {t("search_clear_recent")}
                  </button>
                }
              >
                {t("search_recent")}
              </SectionHeader>
              <div className="flex flex-wrap gap-2">
                {recentSearches.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => submitSearch(term)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-surface border border-separator px-3.5 py-1.5 text-sm text-foreground hover:bg-surface-elevated transition-colors cursor-pointer"
                  >
                    <Clock className="w-3.5 h-3.5 text-muted" aria-hidden="true" />
                    <span>{term}</span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {exploreGames.length > 0 && (
            <section>
              <SectionHeader>{t("search_explore")}</SectionHeader>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4">
                {exploreGames.map((game) => {
                  const inLib = libraryIds.has(game.id)
                  return (
                    <GameCard
                      key={game.id}
                      id={game.id}
                      title={game.title}
                      coverUrl={game.coverUrl}
                      firstReleaseDate={game.firstReleaseDate}
                      rating={game.igdbRating}
                      coverAction={
                        inLib ? (
                          <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-md bg-black/75 backdrop-blur-md px-1.5 py-0.5 text-[10px] font-status font-semibold text-[#6ce58b]">
                            <Check className="w-3 h-3" aria-hidden="true" />
                            {t("search_in_library_badge")}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault()
                              e.stopPropagation()
                              setQuickAddGame({
                                id: game.id,
                                title: game.title,
                                releaseYear: game.firstReleaseDate
                                  ? new Date(game.firstReleaseDate).getFullYear()
                                  : null,
                              })
                            }}
                            aria-label={`${t("add_game")} ${game.title}`}
                            className="absolute bottom-2 right-2 w-7 h-7 rounded-full bg-primary text-white hover:bg-primary-hover flex items-center justify-center shadow-md cursor-pointer"
                          >
                            <Plus className="w-4 h-4" aria-hidden="true" />
                          </button>
                        )
                      }
                    />
                  )
                })}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Results: Library Matches + IGDB Catalog */}
      {hasSearched && (
        <div className="flex flex-col gap-7">
          {libraryHits.length > 0 && (
            <section>
              <SectionHeader>{t("header_search_in_library")}</SectionHeader>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4">
                {libraryHits.map((hit) => (
                  <GameCard
                    key={`lib-${hit.id}`}
                    id={hit.id}
                    title={hit.title}
                    coverUrl={hit.coverUrl}
                    releaseYear={hit.releaseYear}
                    status={hit.status}
                    platform={hit.platform}
                    personalRating={hit.rating}
                    enableCoverTransition={false}
                  />
                ))}
              </div>
            </section>
          )}

          {filteredCatalog.length > 0 ? (
            <section>
              <SectionHeader>{t("search_catalog_title")}</SectionHeader>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4">
                {filteredCatalog.map((game) => {
                  const inLib = libraryIds.has(game.id)
                  return (
                    <GameCard
                      key={game.id}
                      id={game.id}
                      title={game.title}
                      coverUrl={game.coverUrl}
                      releaseYear={game.releaseYear}
                      rating={game.rating}
                      gameType={game.gameType}
                      coverAction={
                        inLib ? (
                          <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-md bg-black/75 backdrop-blur-md px-1.5 py-0.5 text-[10px] font-status font-semibold text-[#6ce58b]">
                            <Check className="w-3 h-3" aria-hidden="true" />
                            {t("search_in_library_badge")}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault()
                              e.stopPropagation()
                              setQuickAddGame({
                                id: game.id,
                                title: game.title,
                                releaseYear: game.releaseYear,
                              })
                            }}
                            aria-label={`${t("add_game")} ${game.title}`}
                            className="absolute bottom-2 right-2 w-7 h-7 rounded-full bg-primary text-white hover:bg-primary-hover flex items-center justify-center shadow-md cursor-pointer"
                          >
                            <Plus className="w-4 h-4" aria-hidden="true" />
                          </button>
                        )
                      }
                    />
                  )
                })}
              </div>
            </section>
          ) : (
            libraryHits.length === 0 &&
            !isSearching && (
              <EmptyState
                icon={<Compass className="w-6 h-6" aria-hidden="true" />}
                title={t("search_empty")}
                description={t("filter_type_empty")}
                action={
                  (typeFilter !== "all" || platformFilter !== "all") && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setTypeFilter("all")
                        setPlatformFilter("all")
                      }}
                    >
                      <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t("filter_type_reset")}</span>
                    </Button>
                  )
                }
              />
            )
          )}
        </div>
      )}

      {quickAddGame && (
        <AddToLibraryModal
          open
          onClose={() => setQuickAddGame(null)}
          gameId={quickAddGame.id}
          gameTitle={quickAddGame.title}
          releaseYear={quickAddGame.releaseYear}
          mode="add"
          customPlatforms={customPlatforms}
          companionSuggestions={companionSuggestions}
          stores={stores}
          plans={plans}
        />
      )}
    </div>
  )
}
