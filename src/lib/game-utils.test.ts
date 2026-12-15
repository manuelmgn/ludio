import { describe, expect, it } from "vitest"
import {
  formatPlaythroughDateLabel,
  formatPlaythroughYearRange,
  getShortPlatformName,
  igdbImageSize,
  STANDARD_PLATFORMS,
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

describe("standard platforms", () => {
  it("includes the requested Nintendo platforms", () => {
    expect(STANDARD_PLATFORMS).toEqual(
      expect.arrayContaining([
        "Nintendo 64",
        "Game Boy Color",
        "Game Boy Advance",
        "Nintendo DS",
        "Game Cube",
        "Wii",
      ])
    )
  })
})

describe("getShortPlatformName", () => {
  it("maps known platforms", () => {
    expect(getShortPlatformName("PlayStation 5")).toBe("PS5")
    expect(getShortPlatformName("Nintendo Switch 2")).toBe("Switch 2")
    expect(getShortPlatformName("Xbox Series X/S")).toBe("Xbox Series")
    expect(getShortPlatformName("Nintendo 64")).toBe("N64")
    expect(getShortPlatformName("Game Boy Color")).toBe("GBC")
    expect(getShortPlatformName("Game Boy Advance")).toBe("GBA")
    expect(getShortPlatformName("Nintendo DS")).toBe("NDS")
    expect(getShortPlatformName("Game Cube")).toBe("Cube")
    expect(getShortPlatformName("Wii")).toBe("Wii")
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

describe("status taxonomy & derived values", () => {
  it("keeps Desexado last and every status has metadata", async () => {
    const { STATUS_ORDER, LIBRARY_STATUS_META } = await import("./game-utils")
    expect(STATUS_ORDER[STATUS_ORDER.length - 1]).toBe("WISH")
    for (const key of STATUS_ORDER) expect(LIBRARY_STATUS_META[key].label).toBeTruthy()
  })

  it("derives effective status", async () => {
    const { getEffectiveStatus } = await import("./game-utils")
    expect(getEffectiveStatus([])).toBe("WISH")
    expect(getEffectiveStatus([{ status: "CASUAL" }])).toBe("CASUAL")
  })

  it("averages playthrough ratings with legacy fallback", async () => {
    const { computeAverageRating } = await import("./game-utils")
    expect(computeAverageRating([{ rating: 5 }, { rating: 4 }, { rating: null }])).toBe(4.5)
    expect(computeAverageRating([{ rating: null }])).toBeNull()
    expect(computeAverageRating([], 3)).toBe(3)
  })

  it("computes inclusive duration only for full dates", async () => {
    const { computeDurationDays } = await import("./game-utils")
    expect(computeDurationDays("2023-05-12", "2023-05-12")).toBe(1)
    expect(computeDurationDays("2023-05-12", "2023-06-12")).toBe(32)
    expect(computeDurationDays("2023", "2023-06-12")).toBeNull()
  })

  it("formats dates in long and compact forms", async () => {
    const { formatDisplayDate } = await import("./game-utils")
    expect(formatDisplayDate("2023-05-12")).toBe("12 mai 2023")
    expect(formatDisplayDate("2023-05-12", true)).toBe("12/05/2023")
    expect(formatDisplayDate("2023")).toBe("2023")
  })
})
