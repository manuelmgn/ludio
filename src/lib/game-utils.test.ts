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

  it("derives effective status by priority order", async () => {
    const { getEffectiveStatus, STATUS_PRIORITY_ORDER } = await import("./game-utils")
    expect(STATUS_PRIORITY_ORDER).toEqual([
      "PLAYING",
      "CASUAL",
      "ON_HOLD",
      "COMPLETED",
      "INFINITE",
      "ABANDONED",
      "NOT_STARTED",
      "WISH",
    ])
    expect(getEffectiveStatus([])).toBe("WISH")
    expect(getEffectiveStatus([{ status: "CASUAL" }])).toBe("CASUAL")
    // Completed beats a newer abandoned playthrough
    expect(getEffectiveStatus([{ status: "ABANDONED" }, { status: "COMPLETED" }])).toBe("COMPLETED")
    // Playing beats casual, on_hold, completed
    expect(
      getEffectiveStatus([{ status: "COMPLETED" }, { status: "CASUAL" }, { status: "PLAYING" }])
    ).toBe("PLAYING")
    // Casual beats on_hold and completed
    expect(getEffectiveStatus([{ status: "COMPLETED" }, { status: "CASUAL" }])).toBe("CASUAL")
    // On hold beats completed
    expect(getEffectiveStatus([{ status: "COMPLETED" }, { status: "ON_HOLD" }])).toBe("ON_HOLD")
    // Completed beats infinite
    expect(getEffectiveStatus([{ status: "INFINITE" }, { status: "COMPLETED" }])).toBe("COMPLETED")
    // Infinite beats abandoned
    expect(getEffectiveStatus([{ status: "ABANDONED" }, { status: "INFINITE" }])).toBe("INFINITE")
    // Abandoned beats not started
    expect(getEffectiveStatus([{ status: "NOT_STARTED" }, { status: "ABANDONED" }])).toBe("ABANDONED")
  })

  it("sorts playthroughs chronologically by date (#1 oldest -> #N newest)", async () => {
    const { sortPlaythroughsChronologically, getPrimaryPlaythrough } = await import("./game-utils")
    // Example from spec: add 2020, then 2016, then 2023 -> order is 2016 (#1), 2020 (#2), 2023 (#3)
    const pts = [
      { id: "a", startDate: "2020", status: "COMPLETED" as const, createdAt: "2026-01-01T00:00:00Z" },
      { id: "b", startDate: "2016", status: "COMPLETED" as const, createdAt: "2026-01-02T00:00:00Z" },
      { id: "c", startDate: "2023", status: "ABANDONED" as const, createdAt: "2026-01-03T00:00:00Z" },
    ]
    const sorted = sortPlaythroughsChronologically(pts)
    expect(sorted.map((p) => p.id)).toEqual(["b", "a", "c"])
    // Does not mutate input
    expect(pts.map((p) => p.id)).toEqual(["a", "b", "c"])

    // Primary playthrough picks highest-priority status (COMPLETED) and most recent among them (2020)
    expect(getPrimaryPlaythrough(pts)?.id).toBe("a")
  })

  it("handles partial dates, endDate fallback, and createdAt fallback when sorting", async () => {
    const { sortPlaythroughsChronologically } = await import("./game-utils")
    const pts = [
      { id: "undated", startDate: null, endDate: null, createdAt: "2025-05-01T00:00:00Z" },
      { id: "full", startDate: "2020-06-15", endDate: null, createdAt: "2026-01-01T00:00:00Z" },
      { id: "year", startDate: "2020", endDate: null, createdAt: "2026-01-02T00:00:00Z" },
      { id: "end-only", startDate: null, endDate: "2019-11", createdAt: "2026-01-03T00:00:00Z" },
    ]
    expect(sortPlaythroughsChronologically(pts).map((p) => p.id)).toEqual([
      "end-only",
      "year",
      "full",
      "undated",
    ])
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

  it("formats net cost with + and celebration emoji when negative (profit)", async () => {
    const { formatCurrency, formatNetCost } = await import("./game-utils")
    expect(formatNetCost(15, "gl")).toBe(formatCurrency(15, "gl"))
    expect(formatNetCost(0, "gl")).toBe(formatCurrency(0, "gl"))
    expect(formatNetCost(-0.001, "gl")).toBe(formatCurrency(0, "gl"))
    expect(formatNetCost(-10.5, "gl")).toBe(`+${formatCurrency(10.5, "gl")} 🎉`)
    expect(formatNetCost(-10.5, "pt")).toBe(`+${formatCurrency(10.5, "pt")} 🎉`)
  })

  it("expands played years through currentYear for ongoing PLAYING/CASUAL playthroughs", async () => {
    const { getPlaythroughPlayedYears } = await import("./game-utils")
    expect(
      getPlaythroughPlayedYears({ status: "PLAYING", startDate: "2024", endDate: null }, 2026)
    ).toEqual([2024, 2025, 2026])
    expect(
      getPlaythroughPlayedYears({ status: "CASUAL", startDate: "2024-06-01", endDate: null }, 2026)
    ).toEqual([2024, 2025, 2026])
    expect(
      getPlaythroughPlayedYears({ status: "PLAYING", startDate: "2026", endDate: null }, 2026)
    ).toEqual([2026])
    expect(
      getPlaythroughPlayedYears({ status: "PLAYING", startDate: null, endDate: null }, 2026)
    ).toEqual([])
    expect(
      getPlaythroughPlayedYears({ status: "COMPLETED", startDate: "2024", endDate: null }, 2026)
    ).toEqual([2024])
    expect(
      getPlaythroughPlayedYears(
        { status: "COMPLETED", startDate: "2023-11-10", endDate: "2025-01-05" },
        2026
      )
    ).toEqual([2023, 2024, 2025])
    expect(
      getPlaythroughPlayedYears({ status: "ON_HOLD", startDate: "2024", endDate: null }, 2026)
    ).toEqual([2024])
  })

  it("unifies iOS and Android into iOS / Android in STANDARD_PLATFORMS and normalizePlatformName", async () => {
    const { STANDARD_PLATFORMS, UNIFIED_MOBILE_PLATFORM, normalizePlatformName } = await import(
      "./game-utils"
    )
    expect(STANDARD_PLATFORMS).toContain(UNIFIED_MOBILE_PLATFORM)
    expect(STANDARD_PLATFORMS).not.toContain("iOS")
    expect(STANDARD_PLATFORMS).not.toContain("Android")
    expect(normalizePlatformName("iOS")).toBe("iOS / Android")
    expect(normalizePlatformName(" android ")).toBe("iOS / Android")
    expect(normalizePlatformName("ios/android")).toBe("iOS / Android")
    expect(normalizePlatformName("Nintendo Switch")).toBe("Nintendo Switch")
  })
})
