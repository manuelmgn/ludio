import { describe, expect, it } from "vitest"
import {
  isoToDisplayDate,
  normalizeDisplayDateInput,
  parseDisplayDateToIso,
  toPickerIsoDate,
} from "./date-input"

describe("isoToDisplayDate", () => {
  it("converts full ISO YYYY-MM-DD to dd/mm/yyyy", () => {
    expect(isoToDisplayDate("2026-04-15")).toBe("15/04/2026")
    expect(isoToDisplayDate("1999-12-01")).toBe("01/12/1999")
  })

  it("converts partial ISO YYYY-MM to mm/yyyy and preserves YYYY", () => {
    expect(isoToDisplayDate("2026-04")).toBe("04/2026")
    expect(isoToDisplayDate("2026")).toBe("2026")
  })

  it("handles empty and nullish values", () => {
    expect(isoToDisplayDate("")).toBe("")
    expect(isoToDisplayDate(null)).toBe("")
    expect(isoToDisplayDate(undefined)).toBe("")
  })
})

describe("normalizeDisplayDateInput", () => {
  it("progressively groups numeric-only input", () => {
    expect(normalizeDisplayDateInput("1")).toBe("1")
    expect(normalizeDisplayDateInput("11")).toBe("11")
    expect(normalizeDisplayDateInput("111")).toBe("11/1")
    expect(normalizeDisplayDateInput("1112")).toBe("11/12")
    expect(normalizeDisplayDateInput("11122")).toBe("11/12/2")
  })

  it("expands a two-digit year in six-digit input", () => {
    const currentYear = new Date().getFullYear()
    const shortYear = String(currentYear % 100).padStart(2, "0")
    expect(normalizeDisplayDateInput(`1112${shortYear}`)).toBe(`11/12/${currentYear}`)
  })

  it("expands a two-digit year when separators are typed", () => {
    const currentYear = new Date().getFullYear()
    const shortYear = String(currentYear % 100).padStart(2, "0")
    expect(normalizeDisplayDateInput(`11/12/${shortYear}`)).toBe(`11/12/${currentYear}`)
  })

  it("preserves supported partial years and months for allowPartial inputs", () => {
    expect(normalizeDisplayDateInput("2026", true)).toBe("2026")
    expect(normalizeDisplayDateInput("2026-04", true)).toBe("2026-04")
    expect(normalizeDisplayDateInput("1112", true)).toBe("11/12")
  })
})

describe("toPickerIsoDate", () => {
  it("returns full valid ISO dates and empty string for partial or invalid dates", () => {
    expect(toPickerIsoDate("2026-04-15")).toBe("2026-04-15")
    expect(toPickerIsoDate("2026-04")).toBe("")
    expect(toPickerIsoDate("2026")).toBe("")
    expect(toPickerIsoDate("2026-02-31")).toBe("")
    expect(toPickerIsoDate("")).toBe("")
  })
})

describe("parseDisplayDateToIso", () => {
  it("parses dd/mm/yyyy to canonical ISO", () => {
    expect(parseDisplayDateToIso("15/04/2026")).toEqual({
      valid: true,
      iso: "2026-04-15",
      display: "15/04/2026",
    })
    expect(parseDisplayDateToIso("5/4/2026")).toEqual({
      valid: true,
      iso: "2026-04-05",
      display: "05/04/2026",
    })
  })

  it("parses six numeric digits as a full date with an expanded year", () => {
    const currentYear = new Date().getFullYear()
    const shortYear = String(currentYear % 100).padStart(2, "0")
    expect(parseDisplayDateToIso(`1112${shortYear}`)).toEqual({
      valid: true,
      iso: `${currentYear}-12-11`,
      display: `11/12/${currentYear}`,
    })
  })

  it("accepts pasted ISO YYYY-MM-DD and normalizes display to dd/mm/yyyy", () => {
    expect(parseDisplayDateToIso("2026-04-15")).toEqual({
      valid: true,
      iso: "2026-04-15",
      display: "15/04/2026",
    })
  })

  it("rejects impossible calendar dates like Feb 31", () => {
    expect(parseDisplayDateToIso("31/02/2026").valid).toBe(false)
    expect(parseDisplayDateToIso("29/02/2025").valid).toBe(false)
    expect(parseDisplayDateToIso("29/02/2024")).toEqual({
      valid: true,
      iso: "2024-02-29",
      display: "29/02/2024",
    })
  })

  it("supports partial dates only when allowPartial is true", () => {
    expect(parseDisplayDateToIso("2024", false).valid).toBe(false)
    expect(parseDisplayDateToIso("04/2024", false).valid).toBe(false)

    expect(parseDisplayDateToIso("2024", true)).toEqual({
      valid: true,
      iso: "2024",
      display: "2024",
    })
    expect(parseDisplayDateToIso("4/2024", true)).toEqual({
      valid: true,
      iso: "2024-04",
      display: "04/2024",
    })
  })

  it("treats empty input as valid empty string", () => {
    expect(parseDisplayDateToIso("   ")).toEqual({
      valid: true,
      iso: "",
      display: "",
    })
  })
})
