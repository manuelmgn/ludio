import type { OtherAcquisitionType, OwnershipStatus, PlaythroughStatus, PrivacyLevel } from "@generated/prisma/enums"

export function sortAlphabetically(items: string[]): string[] {
  return [...items].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }))
}

export function sortByNameAlphabetically<T extends { name: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }))
}

export const UNIFIED_MOBILE_PLATFORM = "iOS / Android"

/** Maps legacy mobile platform names ("iOS", "Android") to the unified "iOS / Android" platform. */
export function normalizePlatformName(platform: string): string {
  const trimmed = platform.trim()
  const lower = trimmed.toLowerCase()
  if (lower === "ios" || lower === "android" || lower === "ios / android" || lower === "ios/android") {
    return UNIFIED_MOBILE_PLATFORM
  }
  return trimmed
}

export const STANDARD_PLATFORMS = sortAlphabetically([
  "Game Boy Advance",
  "Game Boy Color",
  "Game Cube",
  UNIFIED_MOBILE_PLATFORM,
  "Nintendo 3DS",
  "Nintendo 64",
  "Nintendo DS",
  "Nintendo Switch",
  "Nintendo Switch 2",
  "PC",
  "PlayStation 2",
  "PlayStation 3",
  "PlayStation 4",
  "PlayStation 5",
  "Retro / Emulador",
  "Steam Deck",
  "Wii",
  "Xbox One",
  "Xbox Series X/S",
])

export type LibraryStatusKey = PlaythroughStatus | "WISH"

export interface StatusStyleMeta {
  label: string
  i18nKey: string
  /** Solid color for dots / bars (hex). */
  color: string
  /** Tailwind classes (static strings so Tailwind can detect them). */
  dot: string
  pill: string
  /** Sub-status (Casual under Playing, Infinite under Completed). */
  parent?: PlaythroughStatus
}

/**
 * Single source of truth for the 8 library states, in display order
 * (`Desexado` always last). Colors follow the iOS dark palette.
 */
export const LIBRARY_STATUS_META: Record<LibraryStatusKey, StatusStyleMeta> = {
  NOT_STARTED: {
    label: "Sen comezar",
    i18nKey: "status_not_started",
    color: "#F472B6",
    dot: "bg-[#F472B6]",
    pill: "bg-[#F472B6]/16 text-[#F9A8D4] border-[#F472B6]/30",
  },
  PLAYING: {
    label: "Xogando",
    i18nKey: "status_playing",
    color: "#0A84FF",
    dot: "bg-[#0A84FF]",
    pill: "bg-[#0A84FF]/18 text-[#64B5FF] border-[#0A84FF]/30",
  },
  CASUAL: {
    label: "Casual",
    i18nKey: "status_casual",
    color: "#64D2FF",
    dot: "bg-[#64D2FF]",
    pill: "bg-[#64D2FF]/16 text-[#7EE0FF] border-[#64D2FF]/30",
    parent: "PLAYING",
  },
  ON_HOLD: {
    label: "Pausado",
    i18nKey: "status_on_hold",
    color: "#FF9F0A",
    dot: "bg-[#FF9F0A]",
    pill: "bg-[#FF9F0A]/18 text-[#FFBE4D] border-[#FF9F0A]/30",
  },
  ABANDONED: {
    label: "Abandonado",
    i18nKey: "status_abandoned",
    color: "#FF453A",
    dot: "bg-[#FF453A]",
    pill: "bg-[#FF453A]/18 text-[#FF7D75] border-[#FF453A]/30",
  },
  COMPLETED: {
    label: "Completado",
    i18nKey: "status_completed",
    color: "#30D158",
    dot: "bg-[#30D158]",
    pill: "bg-[#30D158]/18 text-[#6CE58B] border-[#30D158]/30",
  },
  INFINITE: {
    label: "Infinito",
    i18nKey: "status_infinite",
    color: "#7ED957",
    dot: "bg-[#7ED957]",
    pill: "bg-[#7ED957]/16 text-[#A8F285] border-[#7ED957]/30",
    parent: "COMPLETED",
  },
  WISH: {
    label: "Desexado",
    i18nKey: "status_wish",
    color: "#5E5CE6",
    dot: "bg-[#5E5CE6]",
    pill: "bg-[#5E5CE6]/20 text-[#8E8CFF] border-[#5E5CE6]/38",
  },
}

/** Display order of every state (Desexado last). */
export const STATUS_ORDER = [
  "NOT_STARTED",
  "PLAYING",
  "CASUAL",
  "ON_HOLD",
  "ABANDONED",
  "COMPLETED",
  "INFINITE",
  "WISH",
] as const satisfies readonly LibraryStatusKey[]

/**
 * Precedence order when deriving a game's effective status from multiple playthroughs.
 * Active/advanced states take priority over less advanced ones (e.g. COMPLETED beats a newer ABANDONED).
 */
export const STATUS_PRIORITY_ORDER = [
  "PLAYING",
  "CASUAL",
  "ON_HOLD",
  "COMPLETED",
  "INFINITE",
  "ABANDONED",
  "NOT_STARTED",
  "WISH",
] as const satisfies readonly LibraryStatusKey[]

const STATUS_PRIORITY_RANK: Record<LibraryStatusKey, number> = Object.fromEntries(
  STATUS_PRIORITY_ORDER.map((status, idx) => [status, idx])
) as Record<LibraryStatusKey, number>

/** Statuses a playthrough can have (everything except the wishlist pseudo-state). */
export const PLAYTHROUGH_STATUS_ORDER = STATUS_ORDER.filter(
  (s): s is PlaythroughStatus => s !== "WISH"
)

export const STATUS_META: Record<PlaythroughStatus, StatusStyleMeta> = LIBRARY_STATUS_META

export const PRIVACY_I18N_KEY: Record<PrivacyLevel, string> = {
  PRIVATE: "privacy_private",
  FOLLOWERS: "privacy_followers",
  PUBLIC: "privacy_public",
}

export const PRIVACY_OPTIONS: { value: PrivacyLevel; i18nKey: string }[] = [
  { value: "PRIVATE", i18nKey: "privacy_private" },
  { value: "FOLLOWERS", i18nKey: "privacy_followers" },
  { value: "PUBLIC", i18nKey: "privacy_public" },
]

export const OWNERSHIP_ORDER = [
  "OWNED",
  "DOWNLOADED",
  "SUBSCRIPTION",
  "BORROWED",
  "GIFTED",
  "SOLD",
] as const satisfies readonly OwnershipStatus[]

export const OWNERSHIP_I18N_KEY: Record<OwnershipStatus, string> = {
  OWNED: "ownership_owned",
  DOWNLOADED: "ownership_downloaded",
  SUBSCRIPTION: "ownership_subscription",
  BORROWED: "ownership_borrowed",
  GIFTED: "ownership_gifted",
  SOLD: "ownership_sold",
}

export const OWNERSHIP_OPTIONS: { value: OwnershipStatus; i18nKey: string }[] =
  OWNERSHIP_ORDER.map((value) => ({ value, i18nKey: OWNERSHIP_I18N_KEY[value] }))

export const OTHER_ACQUISITION_ORDER = [
  "DOWNLOADED",
  "BORROWED",
  "FREE",
  "ALREADY_OWNED",
] as const satisfies readonly OtherAcquisitionType[]

export const OTHER_ACQUISITION_I18N_KEY: Record<OtherAcquisitionType, string> = {
  DOWNLOADED: "ownership_downloaded",
  BORROWED: "ownership_borrowed",
  FREE: "other_acquisition_free",
  ALREADY_OWNED: "other_acquisition_already_owned",
}

export const OTHER_ACQUISITION_OPTIONS: { value: OtherAcquisitionType; i18nKey: string }[] =
  OTHER_ACQUISITION_ORDER.map((value) => ({
    value,
    i18nKey: OTHER_ACQUISITION_I18N_KEY[value],
  }))

export interface PlaythroughOwnershipInput {
  isPhysical?: boolean
  purchaseGifted?: boolean
  purchasePrice?: number | null
  purchaseStoreId?: string | null
  purchaseStore?: { name: string } | null
  purchaseDate?: string | null
  saleGifted?: boolean
  salePrice?: number | null
  saleStoreId?: string | null
  saleStore?: { name: string } | null
  saleDate?: string | null
  includedInPlan?: boolean
  otherAcquisition?: OtherAcquisitionType | null
}

function hasPurchaseInfo(p: PlaythroughOwnershipInput): boolean {
  return (
    Boolean(p.purchaseGifted) ||
    p.purchasePrice != null ||
    Boolean(p.purchaseStoreId) ||
    Boolean(p.purchaseStore) ||
    Boolean(p.purchaseDate)
  )
}

function hasSaleInfo(p: PlaythroughOwnershipInput): boolean {
  return (
    p.salePrice != null ||
    Boolean(p.saleStoreId) ||
    Boolean(p.saleStore) ||
    Boolean(p.saleDate)
  )
}

function hasAcquisitionData(p: PlaythroughOwnershipInput): boolean {
  return (
    hasPurchaseInfo(p) ||
    hasSaleInfo(p) ||
    Boolean(p.saleGifted) ||
    Boolean(p.includedInPlan) ||
    p.otherAcquisition != null
  )
}

/**
 * Returns true if the user currently holds a physical copy of the game
 * (acquired via purchase, gift, or ALREADY_OWNED, marked physical, and not sold/gifted away).
 */
export function hasPhysicalCopy(playthroughs: PlaythroughOwnershipInput[]): boolean {
  return playthroughs.some((p) => {
    if (p.includedInPlan) return false
    const acquired = hasPurchaseInfo(p) || p.otherAcquisition === "ALREADY_OWNED"
    const disposed = hasSaleInfo(p) || Boolean(p.saleGifted)
    return acquired && p.isPhysical !== false && !disposed
  })
}

/**
 * Automatically derives the effective ownership status from playthrough acquisition data,
 * falling back to any legacy `LibraryEntry.ownership` value when no acquisition data exists.
 */
export function deriveEffectiveOwnership(
  playthroughs: PlaythroughOwnershipInput[],
  legacyOwnership?: OwnershipStatus | null
): OwnershipStatus | null {
  if (hasPhysicalCopy(playthroughs)) return "OWNED"

  if (playthroughs.some(hasSaleInfo)) return "SOLD"
  if (playthroughs.some((p) => Boolean(p.saleGifted))) return "GIFTED"
  if (playthroughs.some((p) => Boolean(p.includedInPlan))) return "SUBSCRIPTION"
  if (playthroughs.some((p) => p.otherAcquisition === "BORROWED")) return "BORROWED"
  if (
    playthroughs.some(
      (p) =>
        p.otherAcquisition === "DOWNLOADED" ||
        p.otherAcquisition === "FREE" ||
        ((hasPurchaseInfo(p) || p.otherAcquisition === "ALREADY_OWNED") && p.isPhysical === false)
    )
  ) {
    return "DOWNLOADED"
  }

  if (playthroughs.some(hasAcquisitionData)) return null
  return legacyOwnership ?? null
}

export function extractYear(dateStr?: string | null): number | null {
  if (!dateStr) return null
  const match = dateStr.match(/\b(19|20)\d{2}\b/)
  return match ? Number(match[0]) : null
}

/** Applies an optional partial share percentage (0 < pct <= 100) to a price, rounded to cents. */
export function effectiveAmount(
  price?: number | null,
  sharePercent?: number | null
): number | null {
  if (price == null) return null
  const factor =
    sharePercent != null && sharePercent > 0 && sharePercent <= 100
      ? sharePercent / 100
      : 1
  return Math.round(price * factor * 100) / 100
}

/** Sum of a playthrough's extra expenses (in-game transactions, DLC…), rounded to cents. */
export function sumExtraExpenses(extraExpenses?: readonly number[] | null): number {
  if (!extraExpenses?.length) return 0
  return Math.round(extraExpenses.reduce((acc, value) => acc + value, 0) * 100) / 100
}

/** Total spent on a playthrough: effective purchase price (after partial %) plus all extra expenses. */
export function playthroughCost(p: {
  purchasePrice?: number | null
  purchaseSharePercent?: number | null
  extraExpenses?: readonly number[] | null
}): number | null {
  const purchase = effectiveAmount(p.purchasePrice, p.purchaseSharePercent)
  const expenses = sumExtraExpenses(p.extraExpenses)
  if (purchase == null && expenses === 0) return null
  return Math.round(((purchase ?? 0) + expenses) * 100) / 100
}

/** Effective sale amount received after applying any partial share percentage. */
export function playthroughSaleAmount(p: {
  salePrice?: number | null
  saleSharePercent?: number | null
}): number | null {
  return effectiveAmount(p.salePrice, p.saleSharePercent)
}

const MAX_PLAYED_YEAR_SPAN = 100

/**
 * Returns every calendar year a playthrough was played (ascending, unique).
 * - When both `startDate` and `endDate` have years (`startY <= endY`), includes every year in `[startY, endY]`.
 * - When `status` is `PLAYING` (or its sub-status `CASUAL`) with a `startDate` and no `endDate`,
 *   assumes the game was played continuously from `startY` through `currentYear`.
 */
export function getPlaythroughPlayedYears(
  playthrough: {
    status?: PlaythroughStatus | LibraryStatusKey
    startDate?: string | null
    endDate?: string | null
  },
  currentYear: number = new Date().getFullYear()
): number[] {
  const startY = extractYear(playthrough.startDate)
  const endY = extractYear(playthrough.endDate)
  const years = new Set<number>()

  if (startY != null) {
    const isOngoing =
      endY == null && (playthrough.status === "PLAYING" || playthrough.status === "CASUAL")
    const rangeEnd = endY ?? (isOngoing && currentYear >= startY ? currentYear : startY)

    if (rangeEnd >= startY && rangeEnd - startY <= MAX_PLAYED_YEAR_SPAN) {
      for (let y = startY; y <= rangeEnd; y++) {
        years.add(y)
      }
    } else {
      years.add(startY)
      if (endY != null) years.add(endY)
    }
  } else if (endY != null) {
    years.add(endY)
  }

  return Array.from(years).sort((a, b) => a - b)
}

/**
 * Formats a compact year range for playthrough switcher pills:
 * - Same year: "2024"
 * - Different years: "24-25"
 * - Only start year: "2026"
 * - Fallback to createdAt year if no start/end date
 */
export function formatPlaythroughYearRange(
  startDate?: string | null,
  endDate?: string | null,
  createdAt?: Date | string
): string {
  const startY = extractYear(startDate)
  const endY = extractYear(endDate)

  if (startY && endY) {
    if (startY === endY) return String(startY)
    return `${String(startY).slice(-2)}-${String(endY).slice(-2)}`
  }
  if (startY) return String(startY)
  if (endY) return String(endY)
  if (createdAt) {
    const d = typeof createdAt === "string" ? new Date(createdAt) : createdAt
    if (!Number.isNaN(d.getTime())) return String(d.getFullYear())
  }
  return ""
}

export function formatPlaythroughDateLabel(
  startDate?: string | null,
  endDate?: string | null
): string {
  if (startDate && endDate) return `${startDate} → ${endDate}`
  if (startDate) return `Desde ${startDate}`
  if (endDate) return `Ata ${endDate}`
  return "Sen datas"
}

export function getShortPlatformName(platform: string): string {
  const map: Record<string, string> = {
    "PlayStation 5": "PS5",
    "PlayStation 4": "PS4",
    "PlayStation 3": "PS3",
    "PlayStation 2": "PS2",
    "PlayStation": "PS1",
    "PlayStation Vita": "PS Vita",
    "PlayStation Portable": "PSP",
    "Nintendo Switch": "Switch",
    "Nintendo Switch 2": "Switch 2",
    "Nintendo 3DS": "3DS",
    "Nintendo 64": "N64",
    "Nintendo DS": "NDS",
    "Game Boy Color": "GBC",
    "Game Boy Advance": "GBA",
    "Game Cube": "Cube",
    "Xbox Series X/S": "Xbox Series",
    "Xbox Series X|S": "Xbox Series",
    "Steam Deck": "Deck",
    "PC (Microsoft Windows)": "PC",
    "Retro / Emulador": "Retro",
  }
  return map[platform] || platform
}

type IGDBImageSize =
  | "micro"
  | "thumb"
  | "cover_small"
  | "cover_small_2x"
  | "cover_big"
  | "cover_big_2x"
  | "screenshot_med"
  | "screenshot_big"
  | "720p"
  | "1080p"

/**
 * Formats an EUR amount using locale-aware decimal formatting (comma in gl-ES / pt-PT).
 */
export function formatCurrency(amount: number, lang: "gl" | "pt" = "gl"): string {
  const locale = lang === "pt" ? "pt-PT" : "gl-ES"
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)
}

/**
 * Formats a game's net cost (invested − recovered).
 * A negative net cost means a net profit, so it renders with a leading `+` and `🎉`.
 */
export function formatNetCost(amount: number, lang: "gl" | "pt" = "gl"): string {
  const roundedCents = Math.round(amount * 100)
  if (roundedCents < 0) {
    return `+${formatCurrency(Math.abs(roundedCents) / 100, lang)} 🎉`
  }
  return formatCurrency(roundedCents === 0 ? 0 : roundedCents / 100, lang)
}

/**
 * Swaps the IGDB image size segment (e.g. t_cover_big → t_cover_small) so small
 * thumbnails don't download full-size artwork upstream. Returns null for null.
 */
export function igdbImageSize(url: string | null, size: IGDBImageSize): string | null {
  if (!url) return null
  return url.replace(/\/t_[a-z0-9_]+\//, `/t_${size}/`)
}

export interface PlaythroughDateComparable {
  startDate?: string | null
  endDate?: string | null
  createdAt?: Date | string | null
  updatedAt?: Date | string | null
  id?: string
}

/**
 * Converts a stored partial/full date string (`YYYY`, `YYYY-MM`, `YYYY-MM-DD`)
 * into a UTC timestamp (ms) for chronological sorting. Returns null if empty/invalid.
 */
export function parsePartialDateToTimestamp(dateStr?: string | null): number | null {
  if (!dateStr) return null
  const trimmed = dateStr.trim()
  const match = trimmed.match(/^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/)
  if (!match) {
    const yearMatch = trimmed.match(/\b(19|20)\d{2}\b/)
    return yearMatch ? Date.UTC(Number(yearMatch[0]), 0, 1) : null
  }
  const year = Number(match[1])
  const month = match[2] ? Number(match[2]) : 1
  const day = match[3] ? Number(match[3]) : 1
  if (month < 1 || month > 12 || day < 1 || day > 31) return null
  return Date.UTC(year, month - 1, day)
}

function toTimestamp(date?: Date | string | null): number | null {
  if (!date) return null
  const ts = date instanceof Date ? date.getTime() : Date.parse(date)
  return Number.isNaN(ts) ? null : ts
}

/**
 * Sorts playthroughs chronologically from oldest (#1) to newest (#N) by date
 * (`startDate`, falling back to `endDate`, then `createdAt`, then `updatedAt`).
 * Does not mutate the input array.
 */
export function sortPlaythroughsChronologically<T extends PlaythroughDateComparable>(
  playthroughs: readonly T[]
): T[] {
  return [...playthroughs].sort((a, b) => {
    const startA = parsePartialDateToTimestamp(a.startDate)
    const startB = parsePartialDateToTimestamp(b.startDate)
    const endA = parsePartialDateToTimestamp(a.endDate)
    const endB = parsePartialDateToTimestamp(b.endDate)
    const createdA = toTimestamp(a.createdAt)
    const createdB = toTimestamp(b.createdAt)
    const updatedA = toTimestamp(a.updatedAt)
    const updatedB = toTimestamp(b.updatedAt)

    const primaryA = startA ?? endA ?? createdA ?? updatedA ?? Infinity
    const primaryB = startB ?? endB ?? createdB ?? updatedB ?? Infinity
    if (primaryA !== primaryB) return primaryA - primaryB

    if (endA != null && endB != null && endA !== endB) return endA - endB
    if (createdA != null && createdB != null && createdA !== createdB) return createdA - createdB
    if (updatedA != null && updatedB != null && updatedA !== updatedB) return updatedA - updatedB
    if (a.id && b.id && a.id !== b.id) return a.id.localeCompare(b.id)
    return 0
  })
}

/**
 * Status of a library entry: highest-priority status across all playthroughs
 * (`STATUS_PRIORITY_ORDER`), or `"WISH"` when it has none.
 */
export function getEffectiveStatus(
  playthroughs: readonly { status: LibraryStatusKey }[]
): LibraryStatusKey {
  if (playthroughs.length === 0) return "WISH"
  let best: LibraryStatusKey = playthroughs[0].status
  let bestRank = STATUS_PRIORITY_RANK[best]
  for (let i = 1; i < playthroughs.length; i++) {
    const status = playthroughs[i].status
    const rank = STATUS_PRIORITY_RANK[status]
    if (rank < bestRank) {
      best = status
      bestRank = rank
    }
  }
  return best
}

/**
 * Returns the representative playthrough for a library entry: the most recent playthrough
 * (by chronological date) among those matching the entry's effective status.
 */
export function getPrimaryPlaythrough<
  T extends { status: LibraryStatusKey } & PlaythroughDateComparable
>(playthroughs: readonly T[]): T | undefined {
  if (playthroughs.length === 0) return undefined
  const bestStatus = getEffectiveStatus(playthroughs)
  const matching = playthroughs.filter((p) => p.status === bestStatus)
  if (matching.length === 1) return matching[0]
  const chronological = sortPlaythroughsChronologically(matching)
  return chronological[chronological.length - 1]
}

/** Average of the non-null playthrough ratings (1 decimal), falling back to a legacy rating. */
export function computeAverageRating(
  playthroughs: { rating?: number | null }[],
  legacyRating?: number | null
): number | null {
  const rated = playthroughs.map((p) => p.rating).filter((r): r is number => typeof r === "number")
  if (rated.length === 0) return legacyRating ?? null
  return Math.round((rated.reduce((a, b) => a + b, 0) / rated.length) * 10) / 10
}

const FULL_DATE = /^\d{4}-\d{2}-\d{2}$/

/** Inclusive day count between two full `YYYY-MM-DD` dates; null for partial/invalid dates. */
export function computeDurationDays(
  startDate?: string | null,
  endDate?: string | null
): number | null {
  if (!startDate || !endDate || !FULL_DATE.test(startDate) || !FULL_DATE.test(endDate)) return null
  const diff = (Date.parse(endDate) - Date.parse(startDate)) / 86_400_000
  return Number.isNaN(diff) || diff < 0 ? null : Math.round(diff) + 1
}

const MONTHS_GL = ["xan", "feb", "mar", "abr", "mai", "xun", "xul", "ago", "set", "out", "nov", "dec"]
const MONTHS_PT = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"]

/**
 * Formats a stored date string. Full dates: `12 mai 2023` (or `12/05/2023` when `compact`).
 * Partial dates (`2023`, `2023-05`) are returned as-is.
 */
export function formatDisplayDate(
  dateStr?: string | null,
  compact = false,
  lang: "gl" | "pt" = "gl"
): string {
  if (!dateStr) return ""
  if (!FULL_DATE.test(dateStr)) return dateStr
  const [y, m, d] = dateStr.split("-")
  const months = lang === "pt" ? MONTHS_PT : MONTHS_GL
  return compact ? `${d}/${m}/${y}` : `${Number(d)} ${months[Number(m) - 1]} ${y}`
}

/** Human-readable relative time ("hai 2 días", "hai 3 semanas") for Home & timeline cards. */
export function formatRelativeTime(date: Date | string, lang: "gl" | "pt" = "gl"): string {
  const ts = typeof date === "string" ? Date.parse(date) : date.getTime()
  if (Number.isNaN(ts)) return ""
  const diffDays = Math.max(0, Math.floor((Date.now() - ts) / 86_400_000))
  const prefix = lang === "pt" ? "há" : "hai"
  if (diffDays === 0) return lang === "pt" ? "hoje" : "hoxe"
  if (diffDays === 1) return `${prefix} 1 ${lang === "pt" ? "dia" : "día"}`
  if (diffDays < 14) return `${prefix} ${diffDays} ${lang === "pt" ? "dias" : "días"}`
  const weeks = Math.floor(diffDays / 7)
  if (weeks < 8) return `${prefix} ${weeks} ${weeks === 1 ? "semana" : "semanas"}`
  const months = Math.floor(diffDays / 30)
  return `${prefix} ${months} ${months === 1 ? (lang === "pt" ? "mês" : "mes") : "meses"}`
}
