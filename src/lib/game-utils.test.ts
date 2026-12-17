import { describe, expect, it } from "vitest"
import {
  deriveEffectiveOwnership,
  formatPlaythroughDateLabel,
  formatPlaythroughYearRange,
  getShortPlatformName,
  hasPhysicalCopy,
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

  it("sums extraExpenses and adds them to playthroughCost", async () => {
    const { sumExtraExpenses, playthroughCost, effectiveAmount, playthroughSaleAmount } =
      await import("./game-utils")
    expect(sumExtraExpenses([])).toBe(0)
    expect(sumExtraExpenses([4.99, 9.99, 0.02])).toBe(15)
    expect(playthroughCost({ purchasePrice: null, extraExpenses: [] })).toBeNull()
    expect(playthroughCost({ purchasePrice: 30, extraExpenses: [4.99, 5.01] })).toBe(40)
    expect(playthroughCost({ purchasePrice: null, extraExpenses: [12.5] })).toBe(12.5)
    expect(effectiveAmount(50, 50)).toBe(25)
    expect(playthroughCost({ purchasePrice: 50, purchaseSharePercent: 50, extraExpenses: [5] })).toBe(30)
    expect(playthroughSaleAmount({ salePrice: 40, saleSharePercent: 50 })).toBe(20)
    expect(playthroughSaleAmount({ salePrice: 40, saleSharePercent: null })).toBe(40)
  })
})

describe("physical copy detection and derived ownership", () => {
  it("detects a currently held physical copy from purchase, received gift or ALREADY_OWNED", () => {
    expect(hasPhysicalCopy([])).toBe(false)
    expect(hasPhysicalCopy([{ isPhysical: true, purchasePrice: 59.99 }])).toBe(true)
    expect(hasPhysicalCopy([{ purchaseStoreId: "store-1" }])).toBe(true)
    expect(hasPhysicalCopy([{ purchaseStore: { name: "Amazon" } }])).toBe(true)
    expect(hasPhysicalCopy([{ purchaseGifted: true, purchaseDate: "2026-01-01" }])).toBe(true)
    expect(hasPhysicalCopy([{ otherAcquisition: "ALREADY_OWNED" }])).toBe(true)
    expect(hasPhysicalCopy([{ otherAcquisition: "ALREADY_OWNED", isPhysical: false }])).toBe(false)
  })

  it("does not count digital, sold, gifted-away or plan copies as physical", () => {
    expect(hasPhysicalCopy([{ purchasePrice: 20, isPhysical: false }])).toBe(false)
    expect(hasPhysicalCopy([{ purchasePrice: 20, salePrice: 10 }])).toBe(false)
    expect(hasPhysicalCopy([{ purchasePrice: 20, saleStoreId: "store-1" }])).toBe(false)
    expect(hasPhysicalCopy([{ purchasePrice: 20, saleStore: { name: "CeX" } }])).toBe(false)
    expect(hasPhysicalCopy([{ purchasePrice: 20, saleDate: "2026-02-01" }])).toBe(false)
    expect(hasPhysicalCopy([{ purchasePrice: 20, saleGifted: true }])).toBe(false)
    expect(hasPhysicalCopy([{ purchasePrice: 20, includedInPlan: true }])).toBe(false)
    expect(
      hasPhysicalCopy([{ otherAcquisition: "BORROWED" }, { otherAcquisition: "DOWNLOADED" }])
    ).toBe(false)
  })

  it("derives ownership in priority order: physical, sold, gifted, plan, borrowed, digital", () => {
    // Physical copy wins over any other playthrough state
    expect(
      deriveEffectiveOwnership([
        { purchasePrice: 30, salePrice: 15 },
        { purchasePrice: 60 },
      ])
    ).toBe("OWNED")
    expect(deriveEffectiveOwnership([{ purchasePrice: 30, salePrice: 15 }])).toBe("SOLD")
    expect(deriveEffectiveOwnership([{ purchasePrice: 30, saleDate: "2026-03-01" }])).toBe("SOLD")
    expect(deriveEffectiveOwnership([{ purchasePrice: 30, saleGifted: true }])).toBe("GIFTED")
    expect(
      deriveEffectiveOwnership([{ purchasePrice: 30, saleGifted: true }, { includedInPlan: true }])
    ).toBe("GIFTED")
    expect(deriveEffectiveOwnership([{ includedInPlan: true, isPhysical: true }])).toBe("SUBSCRIPTION")
    expect(deriveEffectiveOwnership([{ otherAcquisition: "BORROWED" }])).toBe("BORROWED")
    expect(deriveEffectiveOwnership([{ otherAcquisition: "DOWNLOADED" }])).toBe("DOWNLOADED")
    expect(deriveEffectiveOwnership([{ otherAcquisition: "FREE" }])).toBe("DOWNLOADED")
    expect(deriveEffectiveOwnership([{ purchasePrice: 20, isPhysical: false }])).toBe("DOWNLOADED")
    expect(deriveEffectiveOwnership([{ purchaseGifted: true, isPhysical: false }])).toBe("DOWNLOADED")
    expect(deriveEffectiveOwnership([{ otherAcquisition: "ALREADY_OWNED", isPhysical: false }])).toBe(
      "DOWNLOADED"
    )
    expect(deriveEffectiveOwnership([{ otherAcquisition: "ALREADY_OWNED", isPhysical: true }])).toBe(
      "OWNED"
    )
  })

  it("falls back to legacy ownership only when playthroughs have no acquisition data", () => {
    expect(deriveEffectiveOwnership([], "OWNED")).toBe("OWNED")
    expect(deriveEffectiveOwnership([], null)).toBeNull()
    expect(deriveEffectiveOwnership([{}], "BORROWED")).toBe("BORROWED")
    expect(deriveEffectiveOwnership([{ includedInPlan: true }], "OWNED")).toBe("SUBSCRIPTION")
    expect(deriveEffectiveOwnership([{ isPhysical: true, purchasePrice: 10 }], "SOLD")).toBe("OWNED")
  })
})
