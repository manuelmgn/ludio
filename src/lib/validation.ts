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

/** YYYY-MM-DD within sane bounds; null otherwise. */
export function normalizeDateString(value: string | null | undefined): string | null {
  const trimmed = value?.trim()
  if (!trimmed) return null
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return null
  const date = new Date(trimmed)
  return Number.isNaN(date.getTime()) ? null : trimmed
}

/** Accepts YYYY, YYYY-MM, or YYYY-MM-DD (or short free-form partial date <= 32 chars if matching safe pattern); null otherwise. */
export function normalizePartialDateString(value: string | null | undefined): string | null {
  const trimmed = value?.trim()
  if (!trimmed || trimmed.length > 32) return null
  if (/^\d{4}$/.test(trimmed)) {
    const year = Number(trimmed)
    return year >= 1950 && year <= 2100 ? trimmed : null
  }
  if (/^\d{4}-(0[1-9]|1[0-2])$/.test(trimmed)) {
    return trimmed
  }
  return normalizeDateString(trimmed)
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

/** Returns false only when both ISO date strings are present and `endDate < startDate`. */
export function isValidDateRange(
  startDate: string | null | undefined,
  endDate: string | null | undefined
): boolean {
  const start = startDate?.trim()
  const end = endDate?.trim()
  if (!start || !end) return true
  return end >= start
}
