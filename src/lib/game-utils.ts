import type { OwnershipStatus, PlaythroughStatus, PrivacyLevel } from "@generated/prisma/enums"

export function sortAlphabetically(items: string[]): string[] {
  return [...items].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }))
}

export function sortByNameAlphabetically<T extends { name: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }))
}

export const STANDARD_PLATFORMS = sortAlphabetically([
  "Android",
  "Game Boy Advance",
  "Game Boy Color",
  "Game Cube",
  "iOS",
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

export function extractYear(dateStr?: string | null): number | null {
  if (!dateStr) return null
  const match = dateStr.match(/\b(19|20)\d{2}\b/)
  return match ? Number(match[0]) : null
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
 * Swaps the IGDB image size segment (e.g. t_cover_big → t_cover_small) so small
 * thumbnails don't download full-size artwork upstream. Returns null for null.
 */
export function igdbImageSize(url: string | null, size: IGDBImageSize): string | null {
  if (!url) return null
  return url.replace(/\/t_[a-z0-9_]+\//, `/t_${size}/`)
}

/** Status of a library entry: latest playthrough's status, or wishlist when it has none. */
export function getEffectiveStatus(
  playthroughs: { status: PlaythroughStatus }[]
): LibraryStatusKey {
  return playthroughs[0]?.status ?? "WISH"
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
