"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { ArrowRight, Compass, Library, Loader2, Search, X } from "lucide-react"
import { useLanguage } from "@/contexts/LanguageContext"
import { searchUnified, type SearchGameItem, type UnifiedLibraryHit } from "@/lib/api/games"
import { GameCover } from "@/components/ui/GameCover"
import { StatusBadge } from "@/components/ui/StatusBadge"
import { notifyNavigationStart } from "@/components/layout/NavigationProgress"

const DEBOUNCE_MS = 260

/** Always-visible instant search for the desktop sidebar (⌘K focuses it, Enter opens /search). */
export function SidebarSearch() {
  const router = useRouter()
  const pathname = usePathname()
  const { t } = useLanguage()

  const [query, setQuery] = useState("")
  const [focused, setFocused] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [libraryHits, setLibraryHits] = useState<UnifiedLibraryHit[]>([])
  const [catalogHits, setCatalogHits] = useState<SearchGameItem[]>([])
  const [hasSearched, setHasSearched] = useState(false)
  const [prevPathname, setPrevPathname] = useState(pathname)

  const containerRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const requestIdRef = useRef(0)

  const reset = useCallback(() => {
    setQuery("")
    setFocused(false)
    setIsLoading(false)
    setHasSearched(false)
    setLibraryHits([])
    setCatalogHits([])
  }, [])

  if (pathname !== prevPathname) {
    setPrevPathname(pathname)
    if (query) {
      setQuery("")
      setFocused(false)
      setIsLoading(false)
      setHasSearched(false)
      setLibraryHits([])
      setCatalogHits([])
    }
  }

  const trimmed = query.trim()
  const showDropdown = focused && trimmed.length >= 2

  const onChange = (value: string) => {
    setQuery(value)
    if (value.trim().length < 2) {
      setIsLoading(false)
      setHasSearched(false)
      setLibraryHits([])
      setCatalogHits([])
    } else {
      setIsLoading(true)
    }
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        inputRef.current?.focus()
        inputRef.current?.select()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  useEffect(() => {
    if (!focused) return
    const onPointer = (e: PointerEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) setFocused(false)
    }
    document.addEventListener("pointerdown", onPointer)
    return () => document.removeEventListener("pointerdown", onPointer)
  }, [focused])

  useEffect(() => {
    if (trimmed.length < 2) {
      requestIdRef.current += 1 // invalidate any in-flight request
      return
    }
    const reqId = ++requestIdRef.current
    const timer = setTimeout(async () => {
      try {
        const res = await searchUnified(trimmed)
        if (reqId !== requestIdRef.current) return
        setLibraryHits(res.success ? res.library : [])
        setCatalogHits(res.success ? res.catalog : [])
        setHasSearched(true)
      } catch {
        if (reqId !== requestIdRef.current) return
        setLibraryHits([])
        setCatalogHits([])
        setHasSearched(true)
      } finally {
        if (reqId === requestIdRef.current) setIsLoading(false)
      }
    }, DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [trimmed])

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    notifyNavigationStart()
    router.push(trimmed.length >= 2 ? `/search?q=${encodeURIComponent(trimmed)}` : "/search")
    reset()
    inputRef.current?.blur()
  }

  const rowClass = "flex items-center gap-3 p-2 rounded-xl hover:bg-fill-tertiary transition-colors group"
  const sectionLabel =
    "px-2 py-1 flex items-center justify-between font-status text-[10px] uppercase tracking-[0.08em] text-muted/80"

  return (
    <div ref={containerRef} className="relative">
      <form
        role="search"
        onSubmit={submit}
        className="flex items-center gap-2 h-9 px-2.5 rounded-[10px] bg-fill-tertiary focus-within:ring-2 focus-within:ring-primary/60 transition-shadow"
      >
        {isLoading ? (
          <Loader2 className="w-4 h-4 animate-spin text-primary-text shrink-0" aria-hidden="true" />
        ) : (
          <Search className="w-4 h-4 text-muted shrink-0" aria-hidden="true" />
        )}
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => setFocused(true)}
          onKeyDown={(e) => e.key === "Escape" && (reset(), inputRef.current?.blur())}
          placeholder={t("header_search_placeholder")}
          aria-label={t("search")}
          className="flex-1 min-w-0 bg-transparent text-[13px] text-foreground placeholder:text-label-tertiary outline-none focus:outline-none focus-visible:outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        {query ? (
          <button type="button" onClick={reset} aria-label={t("header_search_clear")} className="text-muted hover:text-foreground cursor-pointer">
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        ) : (
          <kbd className="font-mono text-[10px] text-label-tertiary">⌘K</kbd>
        )}
      </form>

      {showDropdown && (
        <div
          role="region"
          aria-label={t("header_search_results_aria")}
          className="popover-enter origin-top-left absolute left-0 top-[calc(100%+8px)] z-50 w-[22rem] max-h-[min(72dvh,32rem)] overflow-y-auto overscroll-contain rounded-2xl bg-surface-elevated border border-separator-strong p-2 flex flex-col gap-1 shadow-xl shadow-black/50"
        >
          {isLoading && !hasSearched && (
            <p className="px-3 py-4 text-xs text-muted flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              {t("header_search_searching")}
            </p>
          )}
          {hasSearched && libraryHits.length + catalogHits.length === 0 && (
            <p className="px-3 py-4 text-xs text-muted">{t("header_search_empty")}</p>
          )}

          {libraryHits.length > 0 && (
            <div className="flex flex-col gap-0.5">
              <div className={sectionLabel}>
                <span className="inline-flex items-center gap-1.5">
                  <Library className="w-3 h-3 text-primary-text" aria-hidden="true" />
                  {t("header_search_in_library")}
                </span>
              </div>
              {libraryHits.map((item) => (
                <Link key={`lib-${item.id}`} href={`/games/${item.id}`} transitionTypes={["nav-forward"]} onClick={reset} className={rowClass}>
                  <GameCover src={item.coverUrl} title={item.title} sizes="36px" igdbSize="cover_small" fallbackIconClassName="w-4 h-4" className="w-9 h-12 rounded-lg shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-foreground truncate">{item.title}</p>
                    <div className="flex items-center gap-1.5 mt-1">
                      <StatusBadge status={item.status} size="xs" />
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}

          {catalogHits.length > 0 && (
            <div className="flex flex-col gap-0.5">
              <div className={sectionLabel}>
                <span className="inline-flex items-center gap-1.5">
                  <Compass className="w-3 h-3 text-[#64d2ff]" aria-hidden="true" />
                  {t("header_search_new_games")}
                </span>
              </div>
              {catalogHits.map((game) => (
                <Link key={`cat-${game.id}`} href={`/games/${game.id}`} transitionTypes={["nav-forward"]} onClick={reset} className={rowClass}>
                  <GameCover src={game.coverUrl} title={game.title} sizes="36px" igdbSize="cover_small" fallbackIconClassName="w-4 h-4" className="w-9 h-12 rounded-lg shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-foreground truncate">{game.title}</p>
                    {game.releaseYear && <p className="mt-1 font-mono text-[10px] text-muted">{game.releaseYear}</p>}
                  </div>
                </Link>
              ))}
            </div>
          )}

          <Link
            href={`/search?q=${encodeURIComponent(trimmed)}`}
            onClick={reset}
            className="mt-1 px-2 pt-2.5 pb-1 border-t border-separator flex items-center justify-between text-xs font-semibold text-primary-text hover:text-white"
          >
            <span className="truncate">{t("header_search_view_all")} &ldquo;{trimmed}&rdquo;</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0 ml-2" aria-hidden="true" />
          </Link>
        </div>
      )}
    </div>
  )
}
