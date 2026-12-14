import { PrivacyLevel, PlaythroughStatus } from "@generated/prisma/enums"

export const PLAYTHROUGH_STATUSES = Object.values(PlaythroughStatus) as string[]
export const PRIVACY_LEVELS = Object.values(PrivacyLevel) as string[]

export const USERNAME_REGEX = /^[a-zA-Z0-9_-]{3,20}$/
export const MIN_PASSWORD_LENGTH = 8
export const MAX_PASSWORD_LENGTH = 72 // bcrypt truncates beyond 72 bytes
export const MAX_EMAIL_LENGTH = 254
export const MAX_ENTITY_NAME_LENGTH = 60

const MAX_TEXT_LENGTH = 10_000
const MAX_PRICE = 1_000_000

export function isValidUsername(value: string): boolean {
  return USERNAME_REGEX.test(value)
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
