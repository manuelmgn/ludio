import { PrivacyLevel, PlaythroughStatus } from "@generated/prisma/enums"

export const PLAYTHROUGH_STATUSES = Object.values(PlaythroughStatus) as string[]
export const PRIVACY_LEVELS = Object.values(PrivacyLevel) as string[]

export const USERNAME_REGEX = /^[a-zA-Z0-9_-]{3,20}$/
export const MIN_PASSWORD_LENGTH = 8
export const MAX_PASSWORD_LENGTH = 72 // bcrypt truncates beyond 72 bytes

const MAX_TEXT_LENGTH = 10_000
const MAX_PRICE = 1_000_000

export function isValidUsername(value: string): boolean {
  return USERNAME_REGEX.test(value)
}

/** Clamps a rating to the 0–5 range; returns null for non-finite input. */
export function normalizeRating(value: number | null | undefined): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null
  if (value < 0 || value > 5) return null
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

/** YYYY-MM-DD (or any trimmed string date) within sane bounds; null otherwise. */
export function normalizeDateString(value: string | null | undefined): string | null {
  const trimmed = value?.trim()
  if (!trimmed) return null
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return null
  const date = new Date(trimmed)
  return Number.isNaN(date.getTime()) ? null : trimmed
}
