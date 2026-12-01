import { describe, expect, it } from "vitest"
import {
  formatPlaythroughDateLabel,
  formatPlaythroughYearRange,
  getShortPlatformName,
  igdbImageSize,
  sortAlphabetically,
  sortByNameAlphabetically,
} from "./game-utils"

describe("formatPlaythroughYearRange", () => {
  it("returns a single year when start and end match", () => {
    expect(formatPlaythroughYearRange("2024-01-01", "2024-12-31")).toBe("2024")
  })

  it("returns a compact range for different years", () => {
    expect(formatPlaythroughYearRange("2024-03-01", "2025-02-01")).toBe("24-25")
  })

  it("returns the only year available", () => {
    expect(formatPlaythroughYearRange("2026-01-01", null)).toBe("2026")
    expect(formatPlaythroughYearRange(null, "2023-05-05")).toBe("2023")
  })

  it("handles partial dates like just a year", () => {
    expect(formatPlaythroughYearRange("2015", "2017")).toBe("15-17")
  })

  it("falls back to createdAt when no dates exist", () => {
    expect(formatPlaythroughYearRange(null, null, "2022-06-01T10:00:00Z")).toBe("2022")
  })

  it("returns empty string when nothing is available", () => {
    expect(formatPlaythroughYearRange(null, null)).toBe("")
  })
})

describe("formatPlaythroughDateLabel", () => {
  it("formats both dates", () => {
    expect(formatPlaythroughDateLabel("2024-01-01", "2024-02-01")).toBe("2024-01-01 → 2024-02-01")
  })

  it("formats start-only and end-only", () => {
    expect(formatPlaythroughDateLabel("2024-01-01", null)).toBe("Desde 2024-01-01")
    expect(formatPlaythroughDateLabel(null, "2024-02-01")).toBe("Ata 2024-02-01")
  })

  it("handles missing dates", () => {
    expect(formatPlaythroughDateLabel(null, null)).toBe("Sen datas")
  })
})

describe("getShortPlatformName", () => {
  it("maps known platforms", () => {
    expect(getShortPlatformName("PlayStation 5")).toBe("PS5")
    expect(getShortPlatformName("Nintendo Switch 2")).toBe("Switch 2")
    expect(getShortPlatformName("Xbox Series X/S")).toBe("Xbox Series")
  })

  it("returns the original name for unknown platforms", () => {
    expect(getShortPlatformName("Dreamcast")).toBe("Dreamcast")
  })
})

describe("igdbImageSize", () => {
  it("swaps the IGDB size segment", () => {
    expect(
      igdbImageSize("//images.igdb.com/igdb/image/upload/t_cover_big/abc.jpg", "cover_small")
    ).toBe("//images.igdb.com/igdb/image/upload/t_cover_small/abc.jpg")
  })

  it("returns null for null input", () => {
    expect(igdbImageSize(null, "thumb")).toBeNull()
  })
})

describe("sort helpers", () => {
  it("sortAlphabetically is case-insensitive and does not mutate", () => {
    const input = ["banana", "Apple", "cherry"]
    expect(sortAlphabetically(input)).toEqual(["Apple", "banana", "cherry"])
    expect(input).toEqual(["banana", "Apple", "cherry"])
  })

  it("sortByNameAlphabetically sorts objects by name", () => {
    const items = [{ name: "Steam" }, { name: "Amazon" }]
    expect(sortByNameAlphabetically(items).map((i) => i.name)).toEqual(["Amazon", "Steam"])
  })
})
