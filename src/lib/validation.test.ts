import { describe, expect, it } from "vitest"
import {
  isPlaythroughStatus,
  isPrivacyLevel,
  normalizeDateString,
  normalizePrice,
  normalizeRating,
  normalizeTextInput,
} from "./validation"

describe("normalizeRating", () => {
  it("accepts ratings in the 0-5 range", () => {
    expect(normalizeRating(3)).toBe(3)
    expect(normalizeRating(0)).toBe(0)
    expect(normalizeRating(5)).toBe(5)
  })

  it("rejects out-of-range and non-finite values", () => {
    expect(normalizeRating(6)).toBeNull()
    expect(normalizeRating(-1)).toBeNull()
    expect(normalizeRating(NaN)).toBeNull()
    expect(normalizeRating(Infinity)).toBeNull()
    expect(normalizeRating(undefined)).toBeNull()
    expect(normalizeRating(null)).toBeNull()
  })
})

describe("normalizeTextInput", () => {
  it("trims whitespace and returns null for empty strings", () => {
    expect(normalizeTextInput("  hola  ")).toBe("hola")
    expect(normalizeTextInput("   ")).toBeNull()
    expect(normalizeTextInput(null)).toBeNull()
    expect(normalizeTextInput(undefined)).toBeNull()
  })

  it("truncates text above the max length", () => {
    expect(normalizeTextInput("abcdef", 3)).toBe("abc")
  })
})

describe("normalizePrice", () => {
  it("accepts non-negative finite prices and rounds cents", () => {
    expect(normalizePrice(19.99)).toBe(19.99)
    expect(normalizePrice(0)).toBe(0)
    expect(normalizePrice(10.999)).toBe(11)
  })

  it("rejects negative, non-finite and absurd values", () => {
    expect(normalizePrice(-5)).toBeNull()
    expect(normalizePrice(NaN)).toBeNull()
    expect(normalizePrice(Number.MAX_VALUE)).toBeNull()
  })
})

describe("enum guards", () => {
  it("validates playthrough statuses", () => {
    expect(isPlaythroughStatus("PLAYING")).toBe(true)
    expect(isPlaythroughStatus("COMPLETED")).toBe(true)
    expect(isPlaythroughStatus("WISHED")).toBe(false)
    expect(isPlaythroughStatus("playing")).toBe(false)
    expect(isPlaythroughStatus(null)).toBe(false)
  })

  it("validates privacy levels", () => {
    expect(isPrivacyLevel("PRIVATE")).toBe(true)
    expect(isPrivacyLevel("PUBLIC")).toBe(true)
    expect(isPrivacyLevel("private")).toBe(false)
    expect(isPrivacyLevel(42)).toBe(false)
  })
})

describe("normalizeDateString", () => {
  it("accepts valid YYYY-MM-DD dates", () => {
    expect(normalizeDateString("2024-02-29")).toBe("2024-02-29")
  })

  it("rejects malformed or empty values", () => {
    expect(normalizeDateString("01/02/2024")).toBeNull()
    expect(normalizeDateString("not a date")).toBeNull()
    expect(normalizeDateString("")).toBeNull()
    expect(normalizeDateString(null)).toBeNull()
  })
})
