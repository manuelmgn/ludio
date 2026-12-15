import type { OwnershipStatus, PlaythroughStatus } from "@generated/prisma/enums"
import { computeAverageRating, getEffectiveStatus, type LibraryStatusKey } from "@/lib/game-utils"

export interface LibraryEntryWithDetails {
  id: string
  /** Legacy game-level rating (fallback when no playthrough has one). */
  rating?: number | null
  isFavorite: boolean
  ownership?: OwnershipStatus | null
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
    rating?: number | null
    purchasePrice?: number | null
    salePrice?: number | null
    purchaseStore?: { name: string } | null
    saleStore?: { name: string } | null
    includedInPlan?: boolean
    plan?: { name: string } | null
  }[]
}

export type SortOption =
  | "updated_desc"
  | "title_asc"
  | "title_desc"
  | "rating_desc"
  | "igdb_desc"
  | "release_desc"
  | "release_asc"
  | "price_desc"
  | "price_asc"

export const ALL = "ALL"
export const ANY_PLAN = "ANY_PLAN"

export interface LibraryFilters {
  query: string
  status: LibraryStatusKey | typeof ALL
  platform: string
  store: string
  plan: string
  ownership: OwnershipStatus | typeof ALL
  favoritesOnly: boolean
  onlyWithPrice: boolean
  sortBy: SortOption
}

export const DEFAULT_FILTERS: LibraryFilters = {
  query: "",
  status: ALL,
  platform: ALL,
  store: ALL,
  plan: ALL,
  ownership: ALL,
  favoritesOnly: false,
  onlyWithPrice: false,
  sortBy: "updated_desc",
}

/** Number of non-default "extra" filters (those living in the Máis filtros tray). */
export function countExtraFilters(f: LibraryFilters): number {
  return [f.store !== ALL, f.plan !== ALL, f.ownership !== ALL, f.onlyWithPrice].filter(Boolean).length
}

export function hasActiveFilters(f: LibraryFilters): boolean {
  return (
    f.query.trim() !== "" ||
    f.status !== ALL ||
    f.platform !== ALL ||
    f.store !== ALL ||
    f.plan !== ALL ||
    f.ownership !== ALL ||
    f.favoritesOnly ||
    f.onlyWithPrice ||
    f.sortBy !== "updated_desc"
  )
}

const timestamp = (d?: Date | string | null) =>
  d ? (d instanceof Date ? d.getTime() : Date.parse(d)) : null

const maxPrice = (e: LibraryEntryWithDetails) =>
  Math.max(...e.playthroughs.map((p) => p.purchasePrice ?? -1), -1)

const minPrice = (e: LibraryEntryWithDetails) =>
  Math.min(
    ...e.playthroughs.filter((p) => p.purchasePrice != null).map((p) => p.purchasePrice as number),
    Infinity
  )

export function entryRating(e: LibraryEntryWithDetails): number | null {
  return computeAverageRating(e.playthroughs, e.rating)
}

export function matchesFilters(e: LibraryEntryWithDetails, f: LibraryFilters): boolean {
  const q = f.query.toLowerCase().trim()
  if (q && !e.game.title.toLowerCase().includes(q)) return false
  if (f.status !== ALL && getEffectiveStatus(e.playthroughs) !== f.status) return false
  if (f.favoritesOnly && !e.isFavorite) return false
  if (f.ownership !== ALL && e.ownership !== f.ownership) return false
  if (f.platform !== ALL && !e.playthroughs.some((p) => p.platform === f.platform)) return false
  if (
    f.store !== ALL &&
    !e.playthroughs.some((p) => p.purchaseStore?.name === f.store || p.saleStore?.name === f.store)
  )
    return false
  if (f.plan === ANY_PLAN) {
    if (!e.playthroughs.some((p) => p.includedInPlan)) return false
  } else if (f.plan !== ALL && !e.playthroughs.some((p) => p.includedInPlan && p.plan?.name === f.plan)) {
    return false
  }
  if (f.onlyWithPrice && !e.playthroughs.some((p) => p.purchasePrice != null || p.salePrice != null)) return false
  return true
}

export function sortEntries(entries: LibraryEntryWithDetails[], sortBy: SortOption): LibraryEntryWithDetails[] {
  const sorted = [...entries]
  const release = (e: LibraryEntryWithDetails, fallback: number) => timestamp(e.game.firstReleaseDate) ?? fallback
  sorted.sort((a, b) => {
    switch (sortBy) {
      case "title_asc":
        return a.game.title.localeCompare(b.game.title)
      case "title_desc":
        return b.game.title.localeCompare(a.game.title)
      case "rating_desc":
        return (entryRating(b) ?? -1) - (entryRating(a) ?? -1)
      case "igdb_desc":
        return (b.game.igdbRating ?? -1) - (a.game.igdbRating ?? -1)
      case "release_desc":
        return release(b, -Infinity) - release(a, -Infinity) || 0
      case "release_asc":
        return release(a, Infinity) - release(b, Infinity) || 0
      case "price_desc":
        return maxPrice(b) - maxPrice(a)
      case "price_asc": {
        const pa = minPrice(a)
        const pb = minPrice(b)
        return pa === pb ? 0 : pa - pb
      }
      default:
        return 0 // already ordered by updatedAt desc
    }
  })
  return sorted
}

export function filterAndSort(entries: LibraryEntryWithDetails[], f: LibraryFilters) {
  return sortEntries(entries.filter((e) => matchesFilters(e, f)), f.sortBy)
}
