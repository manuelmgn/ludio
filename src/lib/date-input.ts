import { MAX_DATE_YEAR, MIN_DATE_YEAR } from "./validation"

const ISO_FULL_RE = /^(\d{4})-(\d{2})-(\d{2})$/
const ISO_MONTH_RE = /^(\d{4})-(\d{2})$/
const YEAR_ONLY_RE = /^(\d{4})$/
const DMY_RE = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/
const MY_RE = /^(\d{1,2})[-/](\d{4})$/

const MIN_YEAR = MIN_DATE_YEAR
const MAX_YEAR = MAX_DATE_YEAR

function pad2(n: number): string {
  return String(n).padStart(2, "0")
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (year < MIN_YEAR || year > MAX_YEAR) return false
  if (month < 1 || month > 12 || day < 1 || day > 31) return false
  const date = new Date(Date.UTC(year, month - 1, day))
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() + 1 === month &&
    date.getUTCDate() === day
  )
}

/**
 * Converts a stored ISO date (`YYYY-MM-DD`, `YYYY-MM`, or `YYYY`) into the
 * frontend display format (`dd-mm-yyyy`, `mm-yyyy`, or `yyyy`).
 */
export function isoToDisplayDate(iso: string | null | undefined): string {
  const trimmed = iso?.trim() ?? ""
  if (!trimmed) return ""

  const fullMatch = ISO_FULL_RE.exec(trimmed)
  if (fullMatch) {
    const [, y, m, d] = fullMatch
    return `${d}-${m}-${y}`
  }

  const monthMatch = ISO_MONTH_RE.exec(trimmed)
  if (monthMatch) {
    const [, y, m] = monthMatch
    return `${m}-${y}`
  }

  return trimmed
}

/**
 * Returns a valid `YYYY-MM-DD` string for native `<input type="date">`, or `""`
 * when the value is empty, partial, or invalid.
 */
export function toPickerIsoDate(iso: string | null | undefined): string {
  const trimmed = iso?.trim() ?? ""
  const match = ISO_FULL_RE.exec(trimmed)
  if (!match) return ""
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  return isValidCalendarDate(year, month, day) ? trimmed : ""
}

export interface ParsedDisplayDate {
  valid: boolean
  /** Canonical ISO value for backend/state (`YYYY-MM-DD`, `YYYY-MM`, `YYYY`, or `""`). */
  iso: string
  /** Normalized frontend display value (`dd-mm-yyyy`, `mm-yyyy`, `yyyy`, or `""`). */
  display: string
}

/**
 * Parses a user-typed frontend date (`dd-mm-yyyy` or `dd/mm/yyyy`, plus optional
 * partial `mm-yyyy` / `yyyy` when `allowPartial` is enabled, and tolerates pasted ISO)
 * into canonical ISO for backend submission + normalized `dd-mm-yyyy` display text.
 */
export function parseDisplayDateToIso(
  raw: string,
  allowPartial = false
): ParsedDisplayDate {
  const trimmed = raw.trim()
  if (!trimmed) {
    return { valid: true, iso: "", display: "" }
  }

  const dmyMatch = DMY_RE.exec(trimmed)
  if (dmyMatch) {
    const day = Number(dmyMatch[1])
    const month = Number(dmyMatch[2])
    const year = Number(dmyMatch[3])
    if (!isValidCalendarDate(year, month, day)) {
      return { valid: false, iso: "", display: trimmed }
    }
    const dd = pad2(day)
    const mm = pad2(month)
    return {
      valid: true,
      iso: `${year}-${mm}-${dd}`,
      display: `${dd}-${mm}-${year}`,
    }
  }

  const isoFullMatch = ISO_FULL_RE.exec(trimmed)
  if (isoFullMatch) {
    const year = Number(isoFullMatch[1])
    const month = Number(isoFullMatch[2])
    const day = Number(isoFullMatch[3])
    if (!isValidCalendarDate(year, month, day)) {
      return { valid: false, iso: "", display: trimmed }
    }
    const dd = pad2(day)
    const mm = pad2(month)
    return {
      valid: true,
      iso: `${year}-${mm}-${dd}`,
      display: `${dd}-${mm}-${year}`,
    }
  }

  if (allowPartial) {
    const yearMatch = YEAR_ONLY_RE.exec(trimmed)
    if (yearMatch) {
      const year = Number(yearMatch[1])
      if (year >= MIN_YEAR && year <= MAX_YEAR) {
        return { valid: true, iso: String(year), display: String(year) }
      }
      return { valid: false, iso: "", display: trimmed }
    }

    const myMatch = MY_RE.exec(trimmed)
    if (myMatch) {
      const month = Number(myMatch[1])
      const year = Number(myMatch[2])
      if (month >= 1 && month <= 12 && year >= MIN_YEAR && year <= MAX_YEAR) {
        const mm = pad2(month)
        return {
          valid: true,
          iso: `${year}-${mm}`,
          display: `${mm}-${year}`,
        }
      }
      return { valid: false, iso: "", display: trimmed }
    }

    const isoMonthMatch = ISO_MONTH_RE.exec(trimmed)
    if (isoMonthMatch) {
      const year = Number(isoMonthMatch[1])
      const month = Number(isoMonthMatch[2])
      if (month >= 1 && month <= 12 && year >= MIN_YEAR && year <= MAX_YEAR) {
        const mm = pad2(month)
        return {
          valid: true,
          iso: `${year}-${mm}`,
          display: `${mm}-${year}`,
        }
      }
      return { valid: false, iso: "", display: trimmed }
    }
  }

  return { valid: false, iso: "", display: trimmed }
}
