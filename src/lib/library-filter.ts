import type { OtherAcquisitionType, OwnershipStatus, PlaythroughStatus } from "@generated/prisma/enums"
import {
  OWNERSHIP_ORDER,
  STATUS_ORDER,
  computeAverageRating,
  deriveEffectiveOwnership,
  getEffectiveStatus,
  getPlaythroughPlayedYears,
  normalizePlatformName,
  playthroughCost,
  sortAlphabetically,
  type LibraryStatusKey,
} from "@/lib/game-utils"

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
    startDate?: string | null
    endDate?: string | null
    createdAt?: Date | string | null
    updatedAt?: Date | string | null
    rating?: number | null
    isPhysical?: boolean
    purchaseGifted?: boolean
    purchasePrice?: number | null
    purchaseSharePercent?: number | null
    purchaseDate?: string | null
    saleGifted?: boolean
    salePrice?: number | null
    saleSharePercent?: number | null
    saleDate?: string | null
    extraExpenses?: number[]
    purchaseStore?: { name: string } | null
    saleStore?: { name: string } | null
    includedInPlan?: boolean
    plan?: { name: string } | null
    otherAcquisition?: OtherAcquisitionType | null
  }[]
}

export const SORT_OPTIONS = [
  "updated_desc",
  "title_asc",
  "title_desc",
  "rating_desc",
  "igdb_desc",
  "release_desc",
  "release_asc",
  "price_desc",
  "price_asc",
] as const

export type SortOption = (typeof SORT_OPTIONS)[number]

export const GROUP_BY_OPTIONS = [
  "none",
  "my_rating",
  "igdb_rating",
  "platform",
  "year_played",
] as const

export type GroupByOption = (typeof GROUP_BY_OPTIONS)[number]

export const LIBRARY_VIEW_MODES = ["poster", "list"] as const
export type LibraryViewMode = (typeof LIBRARY_VIEW_MODES)[number]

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
  groupBy: GroupByOption
}

export interface DefaultLibraryView extends Omit<LibraryFilters, "query"> {
  viewMode: LibraryViewMode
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
  groupBy: "none",
}

export const DEFAULT_LIBRARY_VIEW: DefaultLibraryView = {
  status: DEFAULT_FILTERS.status,
  platform: DEFAULT_FILTERS.platform,
  store: DEFAULT_FILTERS.store,
  plan: DEFAULT_FILTERS.plan,
  ownership: DEFAULT_FILTERS.ownership,
  favoritesOnly: DEFAULT_FILTERS.favoritesOnly,
  onlyWithPrice: DEFAULT_FILTERS.onlyWithPrice,
  sortBy: DEFAULT_FILTERS.sortBy,
  groupBy: DEFAULT_FILTERS.groupBy,
  viewMode: "poster",
}

const VALID_STATUS_SET = new Set<string>([ALL, ...STATUS_ORDER])
const VALID_OWNERSHIP_SET = new Set<string>([ALL, ...OWNERSHIP_ORDER])
const VALID_SORT_SET = new Set<string>(SORT_OPTIONS)
const VALID_GROUP_SET = new Set<string>(GROUP_BY_OPTIONS)
const VALID_VIEW_MODE_SET = new Set<string>(LIBRARY_VIEW_MODES)
const MAX_FILTER_STRING_LEN = 120

function parseFilterString(raw: unknown, allowAnyPlan = false): string {
  if (typeof raw !== "string") return ALL
  const trimmed = raw.trim()
  if (!trimmed || trimmed === ALL || trimmed.length > MAX_FILTER_STRING_LEN) return ALL
  if (allowAnyPlan && trimmed === ANY_PLAN) return ANY_PLAN
  return trimmed
}

/**
 * Validates and normalizes an untrusted/persisted default library view payload,
 * falling back to `DEFAULT_LIBRARY_VIEW` for any missing or invalid field.
 */
export function parseDefaultLibraryView(raw: unknown): DefaultLibraryView {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ...DEFAULT_LIBRARY_VIEW }
  }
  const obj = raw as Record<string, unknown>

  const status =
    typeof obj.status === "string" && VALID_STATUS_SET.has(obj.status)
      ? (obj.status as LibraryStatusKey | typeof ALL)
      : DEFAULT_LIBRARY_VIEW.status

  const ownership =
    typeof obj.ownership === "string" && VALID_OWNERSHIP_SET.has(obj.ownership)
      ? (obj.ownership as OwnershipStatus | typeof ALL)
      : DEFAULT_LIBRARY_VIEW.ownership

  const sortBy =
    typeof obj.sortBy === "string" && VALID_SORT_SET.has(obj.sortBy)
      ? (obj.sortBy as SortOption)
      : DEFAULT_LIBRARY_VIEW.sortBy

  const groupBy =
    typeof obj.groupBy === "string" && VALID_GROUP_SET.has(obj.groupBy)
      ? (obj.groupBy as GroupByOption)
      : DEFAULT_LIBRARY_VIEW.groupBy

  const viewMode =
    typeof obj.viewMode === "string" && VALID_VIEW_MODE_SET.has(obj.viewMode)
      ? (obj.viewMode as LibraryViewMode)
      : DEFAULT_LIBRARY_VIEW.viewMode

  const parsedPlatform = parseFilterString(obj.platform)

  return {
    status,
    platform: parsedPlatform === ALL ? ALL : normalizePlatformName(parsedPlatform),
    store: parseFilterString(obj.store),
    plan: parseFilterString(obj.plan, true),
    ownership,
    favoritesOnly: typeof obj.favoritesOnly === "boolean" ? obj.favoritesOnly : DEFAULT_LIBRARY_VIEW.favoritesOnly,
    onlyWithPrice: typeof obj.onlyWithPrice === "boolean" ? obj.onlyWithPrice : DEFAULT_LIBRARY_VIEW.onlyWithPrice,
    sortBy,
    groupBy,
    viewMode,
  }
}

export function areLibraryViewsEqual(a: DefaultLibraryView, b: DefaultLibraryView): boolean {
  return (
    a.status === b.status &&
    a.platform === b.platform &&
    a.store === b.store &&
    a.plan === b.plan &&
    a.ownership === b.ownership &&
    a.favoritesOnly === b.favoritesOnly &&
    a.onlyWithPrice === b.onlyWithPrice &&
    a.sortBy === b.sortBy &&
    a.groupBy === b.groupBy &&
    a.viewMode === b.viewMode
  )
}

/** Number of non-default "extra" filters (those living in the Máis filtros tray). */
export function countExtraFilters(f: LibraryFilters): number {
  return [
    f.platform !== ALL,
    f.store !== ALL,
    f.plan !== ALL,
    f.ownership !== ALL,
    f.onlyWithPrice,
  ].filter(Boolean).length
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
    f.sortBy !== "updated_desc" ||
    f.groupBy !== "none"
  )
}

const timestamp = (d?: Date | string | null) =>
  d ? (d instanceof Date ? d.getTime() : Date.parse(d)) : null

const maxPrice = (e: LibraryEntryWithDetails) =>
  Math.max(...e.playthroughs.map((p) => playthroughCost(p) ?? -1), -1)

const minPrice = (e: LibraryEntryWithDetails) =>
  Math.min(
    ...e.playthroughs
      .map((p) => playthroughCost(p))
      .filter((cost): cost is number => cost != null),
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
  if (f.ownership !== ALL && deriveEffectiveOwnership(e.playthroughs, e.ownership) !== f.ownership) return false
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
  if (
    f.onlyWithPrice &&
    !e.playthroughs.some((p) => playthroughCost(p) != null || p.salePrice != null)
  )
    return false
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

export interface LibraryGroup {
  key: string
  kind: Exclude<GroupByOption, "none"> | "empty"
  /** Numeric value for rating (1..5), IGDB band lower bound (0..90), or year (e.g. 2025). */
  numericValue?: number
  /** Display label for platform, IGDB band ("90–100"), or year ("2025"). */
  label?: string
  entries: LibraryEntryWithDetails[]
}

export function entryPlatforms(e: LibraryEntryWithDetails): string[] {
  const platforms = new Set<string>()
  for (const p of e.playthroughs) {
    const trimmed = p.platform?.trim()
    if (trimmed) platforms.add(trimmed)
  }
  return Array.from(platforms)
}

export function entryPlayedYears(
  e: LibraryEntryWithDetails,
  currentYear?: number
): number[] {
  const years = new Set<number>()
  for (const p of e.playthroughs) {
    for (const y of getPlaythroughPlayedYears(p, currentYear)) {
      years.add(y)
    }
  }
  return Array.from(years).sort((a, b) => b - a)
}

export function groupEntries(
  entries: LibraryEntryWithDetails[],
  groupBy: Exclude<GroupByOption, "none">,
  options?: { platformFilter?: string; currentYear?: number }
): LibraryGroup[] {
  const buckets = new Map<string, LibraryGroup>()
  const addToBucket = (
    key: string,
    meta: Omit<LibraryGroup, "key" | "entries">,
    entry: LibraryEntryWithDetails
  ) => {
    let group = buckets.get(key)
    if (!group) {
      group = { key, ...meta, entries: [] }
      buckets.set(key, group)
    }
    group.entries.push(entry)
  }

  for (const entry of entries) {
    switch (groupBy) {
      case "my_rating": {
        const r = entryRating(entry)
        if (r != null && r > 0) {
          const stars = Math.min(5, Math.max(1, Math.round(r)))
          addToBucket(`rating-${stars}`, { kind: "my_rating", numericValue: stars }, entry)
        } else {
          addToBucket("empty", { kind: "empty" }, entry)
        }
        break
      }

      case "igdb_rating": {
        const raw = entry.game.igdbRating
        if (raw != null && Number.isFinite(raw)) {
          const clamped = Math.max(0, Math.min(100, Math.floor(raw)))
          const band = clamped >= 90 ? 90 : Math.floor(clamped / 10) * 10
          const label = band === 90 ? "90–100" : `${band}–${band + 9}`
          addToBucket(`igdb-${band}`, { kind: "igdb_rating", numericValue: band, label }, entry)
        } else {
          addToBucket("empty", { kind: "empty" }, entry)
        }
        break
      }

      case "platform": {
        let platforms = entryPlatforms(entry)
        if (options?.platformFilter && options.platformFilter !== ALL) {
          platforms = platforms.filter((p) => p === options.platformFilter)
        }
        if (platforms.length > 0) {
          for (const platform of platforms) {
            addToBucket(`platform-${platform}`, { kind: "platform", label: platform }, entry)
          }
        } else {
          addToBucket("empty", { kind: "empty" }, entry)
        }
        break
      }

      case "year_played": {
        const years = entryPlayedYears(entry, options?.currentYear)
        if (years.length > 0) {
          for (const year of years) {
            addToBucket(`year-${year}`, { kind: "year_played", numericValue: year, label: String(year) }, entry)
          }
        } else {
          addToBucket("empty", { kind: "empty" }, entry)
        }
        break
      }
    }
  }

  const emptyGroup = buckets.get("empty")
  const nonEmpty = Array.from(buckets.values()).filter((g) => g.kind !== "empty")

  if (groupBy === "platform") {
    const sortedNames = sortAlphabetically(nonEmpty.map((g) => g.label ?? ""))
    const byName = new Map(nonEmpty.map((g) => [g.label ?? "", g]))
    const ordered = sortedNames.map((name) => byName.get(name)!).filter(Boolean)
    return emptyGroup ? [...ordered, emptyGroup] : ordered
  }

  // my_rating, igdb_rating, year_played all sort descending by numericValue
  nonEmpty.sort((a, b) => (b.numericValue ?? -Infinity) - (a.numericValue ?? -Infinity))
  return emptyGroup ? [...nonEmpty, emptyGroup] : nonEmpty
}
