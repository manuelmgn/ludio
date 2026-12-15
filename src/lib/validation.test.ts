import { describe, expect, it } from "vitest"
import {
  isPlaythroughStatus,
  isPrivacyLevel,
  isValidDateRange,
  isValidEmail,
  isValidUsername,
  normalizeCompanionNames,
  normalizeDateString,
  normalizePartialDateString,
  normalizePrice,
  normalizeRating,
  normalizeTextInput,
  parseOptionalPrice,
  parsePrivacyLevel,
} from "./validation"

describe("normalizeRating", () => {
  it("accepts integer ratings in the 1-5 range", () => {
    expect(normalizeRating(1)).toBe(1)
    expect(normalizeRating(3)).toBe(3)
    expect(normalizeRating(5)).toBe(5)
  })

  it("rejects 0, non-integers, out-of-range and non-finite values", () => {
    expect(normalizeRating(0)).toBeNull()
    expect(normalizeRating(3.5)).toBeNull()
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

describe("normalizePartialDateString", () => {
  it("accepts YYYY, YYYY-MM, and YYYY-MM-DD", () => {
    expect(normalizePartialDateString("2024")).toBe("2024")
    expect(normalizePartialDateString("2024-05")).toBe("2024-05")
    expect(normalizePartialDateString("2024-05-12")).toBe("2024-05-12")
  })

  it("rejects invalid partial dates", () => {
    expect(normalizePartialDateString("2024-13")).toBeNull()
    expect(normalizePartialDateString("1800")).toBeNull()
    expect(normalizePartialDateString("yesterday")).toBeNull()
    expect(normalizePartialDateString("")).toBeNull()
  })
})

describe("isValidUsername", () => {
  it("accepts valid 3-20 alphanumeric/underscore/hyphen usernames", () => {
    expect(isValidUsername("abc")).toBe(true)
    expect(isValidUsername("Player_01-x")).toBe(true)
    expect(isValidUsername("a".repeat(20))).toBe(true)
  })

  it("rejects too short, too long, or invalid characters", () => {
    expect(isValidUsername("ab")).toBe(false)
    expect(isValidUsername("a".repeat(21))).toBe(false)
    expect(isValidUsername("user name")).toBe(false)
    expect(isValidUsername("user@name")).toBe(false)
  })
})

describe("parseOptionalPrice", () => {
  it("parses empty strings as valid null and non-negative decimals rounded to cents", () => {
    expect(parseOptionalPrice("")).toEqual({ valid: true, value: null })
    expect(parseOptionalPrice("   ")).toEqual({ valid: true, value: null })
    expect(parseOptionalPrice("0")).toEqual({ valid: true, value: 0 })
    expect(parseOptionalPrice("29.995")).toEqual({ valid: true, value: 30 })
  })

  it("rejects negative or non-numeric strings", () => {
    expect(parseOptionalPrice("-1")).toEqual({ valid: false, value: null })
    expect(parseOptionalPrice("abc")).toEqual({ valid: false, value: null })
  })
})

describe("isValidDateRange", () => {
  it("accepts missing dates or chronological ranges", () => {
    expect(isValidDateRange("", "")).toBe(true)
    expect(isValidDateRange("2025-01-01", "")).toBe(true)
    expect(isValidDateRange("2025-01-01", "2025-01-01")).toBe(true)
    expect(isValidDateRange("2025-01-01", "2025-06-15")).toBe(true)
  })

  it("rejects endDate before startDate", () => {
    expect(isValidDateRange("2025-06-15", "2025-01-01")).toBe(false)
  })
})

describe("isValidEmail", () => {
  it("accepts standard email addresses", () => {
    expect(isValidEmail("user@example.com")).toBe(true)
    expect(isValidEmail("first.last+tag@sub.domain.org")).toBe(true)
  })

  it("rejects malformed email addresses", () => {
    expect(isValidEmail("")).toBe(false)
    expect(isValidEmail("not-an-email")).toBe(false)
    expect(isValidEmail("user@domain")).toBe(false)
    expect(isValidEmail("user @domain.com")).toBe(false)
  })
})

describe("parsePrivacyLevel", () => {
  it("returns valid privacy levels and falls back for invalid input", () => {
    expect(parsePrivacyLevel("PUBLIC")).toBe("PUBLIC")
    expect(parsePrivacyLevel("PRIVATE")).toBe("PRIVATE")
    expect(parsePrivacyLevel("INVALID")).toBe("PRIVATE")
    expect(parsePrivacyLevel(null)).toBe("PRIVATE")
    expect(parsePrivacyLevel(undefined)).toBe("PRIVATE")
  })
})

describe("normalizeCompanionNames", () => {
  it("splits comma-separated names and discards empty entries", () => {
    expect(normalizeCompanionNames(" Ana, Bruno , ,")).toEqual(["Ana", "Bruno"])
    expect(normalizeCompanionNames("Ana")).toEqual(["Ana"])
  })

  it("accepts arrays and splits comma-separated array entries", () => {
    expect(normalizeCompanionNames([" Ana ", "Bruno, Carla"])).toEqual([
      "Ana",
      "Bruno",
      "Carla",
    ])
  })

  it("deduplicates names case-insensitively and preserves the first spelling", () => {
    expect(normalizeCompanionNames("Ana, ana, ANA, Bruno")).toEqual(["Ana", "Bruno"])
  })

  it("returns an empty list for missing or blank input", () => {
    expect(normalizeCompanionNames(" , ")).toEqual([])
    expect(normalizeCompanionNames(null)).toEqual([])
    expect(normalizeCompanionNames(undefined)).toEqual([])
  })

  it("limits each name to 60 characters", () => {
    expect(normalizeCompanionNames("a".repeat(61))).toEqual(["a".repeat(60)])
  })

  it("limits a playthrough to 50 unique companions", () => {
    const names = Array.from({ length: 51 }, (_, index) => `Person ${index}`)
    expect(normalizeCompanionNames(names)).toHaveLength(50)
  })
})
