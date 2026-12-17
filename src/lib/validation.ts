import { OtherAcquisitionType, OwnershipStatus, PrivacyLevel, PlaythroughStatus } from "@generated/prisma/enums"

export const PLAYTHROUGH_STATUSES = Object.values(PlaythroughStatus) as string[]
export const PRIVACY_LEVELS = Object.values(PrivacyLevel) as string[]
export const OWNERSHIP_STATUSES = Object.values(OwnershipStatus) as string[]
export const OTHER_ACQUISITION_TYPES = Object.values(OtherAcquisitionType) as string[]

export const USERNAME_REGEX = /^[a-zA-Z0-9_-]{3,20}$/
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
export const MIN_PASSWORD_LENGTH = 8
export const MAX_PASSWORD_LENGTH = 72 // bcrypt truncates beyond 72 bytes
export const MAX_EMAIL_LENGTH = 254
export const MAX_ENTITY_NAME_LENGTH = 60
export const MAX_COMPANIONS_PER_PLAYTHROUGH = 50
export const MAX_EXTRA_EXPENSES_PER_PLAYTHROUGH = 50

const MAX_TEXT_LENGTH = 10_000
const MAX_PRICE = 1_000_000

export function isValidUsername(value: string): boolean {
  return USERNAME_REGEX.test(value)
}

export function isValidEmail(value: string): boolean {
  return value.length <= MAX_EMAIL_LENGTH && EMAIL_REGEX.test(value)
}

/** Validates an integer rating in the 1–5 range; returns null for invalid or 0/unset input. */
export function normalizeRating(value: number | null | undefined): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || !Number.isInteger(value)) {
    return null
  }
  if (value < 1 || value > 5) return null
  return value
}

/** Trims and truncates free text; returns null when empty after trimming. */
export function normalizeTextInput(
  value: string | null | undefined,
  maxLength = MAX_TEXT_LENGTH
): string | null {
  const trimmed = value?.trim()
  if (!trimmed) return null
  return trimmed.slice(0, maxLength)
}

export function normalizeCompanionNames(
  value: string | string[] | null | undefined
): string[] {
  const entries = Array.isArray(value) ? value : [value]
  const seen = new Set<string>()
  const names: string[] = []

  for (const entry of entries) {
    if (typeof entry !== "string") continue
    for (const rawName of entry.split(",")) {
      const name = normalizeTextInput(rawName, MAX_ENTITY_NAME_LENGTH)
      if (!name) continue
      const normalizedName = name.toLowerCase()
      if (seen.has(normalizedName)) continue
      seen.add(normalizedName)
      names.push(name)
      if (names.length === MAX_COMPANIONS_PER_PLAYTHROUGH) return names
    }
  }

  return names
}

/** Clamps a price to [0, MAX_PRICE]; returns null for non-finite or negative input. */
export function normalizePrice(value: number | null | undefined): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null
  if (value < 0 || value > MAX_PRICE) return null
  return Math.round(value * 100) / 100
}

/** Clamps a partial share percentage to (0, 100]; returns null for unset or out-of-range input. */
export function normalizeSharePercent(value: number | null | undefined): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null
  if (value <= 0 || value > 100) return null
  return Math.round(value * 100) / 100
}

/**
 * Sanitizes a list of extra expense amounts: keeps only valid prices > 0
 * (rounded to cents) and caps the list at `MAX_EXTRA_EXPENSES_PER_PLAYTHROUGH`.
 */
export function normalizeExtraExpenses(value: unknown): number[] {
  if (!Array.isArray(value)) return []
  const expenses: number[] = []
  for (const raw of value) {
    const amount = normalizePrice(typeof raw === "string" ? Number(raw) : (raw as number))
    if (amount === null || amount <= 0) continue
    expenses.push(amount)
    if (expenses.length === MAX_EXTRA_EXPENSES_PER_PLAYTHROUGH) break
  }
  return expenses
}

export function isPlaythroughStatus(value: unknown): value is PlaythroughStatus {
  return typeof value === "string" && PLAYTHROUGH_STATUSES.includes(value)
}

export function isPrivacyLevel(value: unknown): value is PrivacyLevel {
  return typeof value === "string" && PRIVACY_LEVELS.includes(value)
}

export function isOwnershipStatus(value: unknown): value is OwnershipStatus {
  return typeof value === "string" && OWNERSHIP_STATUSES.includes(value)
}

export function isOtherAcquisitionType(value: unknown): value is OtherAcquisitionType {
  return typeof value === "string" && OTHER_ACQUISITION_TYPES.includes(value)
}

export function normalizeOtherAcquisition(value: unknown): OtherAcquisitionType | null {
  return isOtherAcquisitionType(value) ? value : null
}

/** Parses any unknown/FormData value into a safe PrivacyLevel, defaulting to PRIVATE. */
export function parsePrivacyLevel(value: unknown): PrivacyLevel {
  return isPrivacyLevel(value) ? value : "PRIVATE"
}

export const MIN_DATE_YEAR = 1950
export const MAX_DATE_YEAR = 2100

/** YYYY-MM-DD with a real calendar day within the supported year bounds; null otherwise. */
export function normalizeDateString(value: string | null | undefined): string | null {
  const trimmed = value?.trim()
  if (!trimmed) return null
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed)
  if (!match) return null

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (year < MIN_DATE_YEAR || year > MAX_DATE_YEAR || month < 1 || month > 12) return null

  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year &&
    date.getUTCMonth() + 1 === month &&
    date.getUTCDate() === day
    ? trimmed
    : null
}

/** Accepts YYYY, YYYY-MM, or YYYY-MM-DD within the supported calendar bounds; null otherwise. */
export function normalizePartialDateString(value: string | null | undefined): string | null {
  const trimmed = value?.trim()
  if (!trimmed) return null
  if (/^\d{4}$/.test(trimmed)) {
    const year = Number(trimmed)
    return year >= MIN_DATE_YEAR && year <= MAX_DATE_YEAR ? trimmed : null
  }
  if (/^(\d{4})-(0[1-9]|1[0-2])$/.test(trimmed)) {
    const year = Number(trimmed.slice(0, 4))
    return year >= MIN_DATE_YEAR && year <= MAX_DATE_YEAR ? trimmed : null
  }
  return normalizeDateString(trimmed)
}

export function isValidDateInput(value: string | null | undefined, allowPartial = false): boolean {
  const trimmed = value?.trim()
  if (!trimmed) return true
  return (allowPartial ? normalizePartialDateString(trimmed) : normalizeDateString(trimmed)) !== null
}

/**
 * Parses an optional price form input string.
 * Returns `{ valid: true, value: null }` when empty, `{ valid: true, value: number }`
 * when a finite non-negative number, or `{ valid: false, value: null }` otherwise.
 */
export function parseOptionalPrice(
  raw: string | null | undefined
): { valid: true; value: number | null } | { valid: false; value: null } {
  const trimmed = raw?.trim()
  if (!trimmed) return { valid: true, value: null }
  const parsed = Number(trimmed)
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > MAX_PRICE) {
    return { valid: false, value: null }
  }
  return { valid: true, value: Math.round(parsed * 100) / 100 }
}

/**
 * Parses an optional partial share percentage input string (0 < pct <= 100).
 * Returns `{ valid: true, value: null }` when empty.
 */
export function parseOptionalSharePercent(
  raw: string | null | undefined
): { valid: true; value: number | null } | { valid: false; value: null } {
  const trimmed = raw?.trim()
  if (!trimmed) return { valid: true, value: null }
  const parsed = Number(trimmed)
  if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 100) {
    return { valid: false, value: null }
  }
  return { valid: true, value: Math.round(parsed * 100) / 100 }
}

/** Parses raw expense inputs from forms; blank rows are ignored, any invalid amount fails. */
export function parseExtraExpenseInputs(
  raw: readonly string[]
): { valid: true; values: number[] } | { valid: false; values: [] } {
  const values: number[] = []
  for (const entry of raw) {
    const parsed = parseOptionalPrice(entry)
    if (!parsed.valid) return { valid: false, values: [] }
    if (parsed.value !== null && parsed.value > 0) values.push(parsed.value)
  }
  if (values.length > MAX_EXTRA_EXPENSES_PER_PLAYTHROUGH) return { valid: false, values: [] }
  return { valid: true, values }
}

/** Compares the earliest possible start with the latest possible end for partial dates. */
export function isValidDateRange(
  startDate: string | null | undefined,
  endDate: string | null | undefined
): boolean {
  const start = normalizePartialDateString(startDate)
  const end = normalizePartialDateString(endDate)
  if (!start || !end) return true
  if (!isValidDateInput(startDate, true) || !isValidDateInput(endDate, true)) return false

  const [startYear, startMonth = "01", startDay = "01"] = start.split("-")
  const [endYear, endMonth = "12", endDay] = end.split("-")
  const lastEndDay = endDay ?? String(new Date(Date.UTC(Number(endYear), Number(endMonth), 0)).getUTCDate())
  return `${endYear}-${endMonth}-${lastEndDay}` >= `${startYear}-${startMonth}-${startDay}`
}
