import { describe, expect, it } from "vitest"
import {
  ANY_PLAN,
  DEFAULT_FILTERS,
  DEFAULT_LIBRARY_VIEW,
  areLibraryViewsEqual,
  countExtraFilters,
  filterAndSort,
  groupEntries,
  hasActiveFilters,
  parseDefaultLibraryView,
  type LibraryEntryWithDetails,
} from "./library-filter"

const entry = (
  id: string,
  title: string,
  extra: Partial<LibraryEntryWithDetails> = {}
): LibraryEntryWithDetails => ({
  id,
  isFavorite: false,
  game: { id, title, coverUrl: null },
  playthroughs: [],
  ...extra,
})

describe("filterAndSort", () => {
  const entries = [
    entry("1", "Hades", { playthroughs: [{ status: "ON_HOLD", platform: "Switch", rating: 5 }], isFavorite: true }),
    entry("2", "Celeste", { playthroughs: [{ status: "COMPLETED", platform: "PC", rating: 3 }] }),
    entry("3", "Ori"),
  ]

  it("filters by effective status including wishlist and multi-playthrough priority", () => {
    expect(filterAndSort(entries, { ...DEFAULT_FILTERS, status: "WISH" }).map((e) => e.id)).toEqual(["3"])
    expect(filterAndSort(entries, { ...DEFAULT_FILTERS, status: "ON_HOLD" }).map((e) => e.id)).toEqual(["1"])

    const multi = [
      entry("4", "Hollow Knight", {
        playthroughs: [
          { status: "ABANDONED", platform: "Switch", startDate: "2025" },
          { status: "COMPLETED", platform: "PC", startDate: "2020" },
        ],
      }),
    ]
    expect(filterAndSort(multi, { ...DEFAULT_FILTERS, status: "COMPLETED" }).map((e) => e.id)).toEqual(["4"])
    expect(filterAndSort(multi, { ...DEFAULT_FILTERS, status: "ABANDONED" })).toEqual([])
  })

  it("filters favorites and platform", () => {
    expect(filterAndSort(entries, { ...DEFAULT_FILTERS, favoritesOnly: true }).map((e) => e.id)).toEqual(["1"])
    expect(filterAndSort(entries, { ...DEFAULT_FILTERS, platform: "PC" }).map((e) => e.id)).toEqual(["2"])
  })

  it("sorts by derived rating", () => {
    expect(filterAndSort(entries, { ...DEFAULT_FILTERS, sortBy: "rating_desc" }).map((e) => e.id)).toEqual(["1", "2", "3"])
  })

  it("includes extraExpenses in price sorting and onlyWithPrice filter", () => {
    const priced = [
      entry("a", "BaseOnly", { playthroughs: [{ status: "COMPLETED", purchasePrice: 20 }] }),
      entry("b", "WithExpenses", {
        playthroughs: [{ status: "COMPLETED", purchasePrice: 15, extraExpenses: [10, 5] }],
      }),
      entry("c", "ExpensesOnly", {
        playthroughs: [{ status: "PLAYING", extraExpenses: [7.5] }],
      }),
      entry("d", "Free"),
    ]
    expect(
      filterAndSort(priced, { ...DEFAULT_FILTERS, onlyWithPrice: true, sortBy: "price_desc" }).map(
        (e) => e.id
      )
    ).toEqual(["b", "a", "c"])
    expect(
      filterAndSort(priced, { ...DEFAULT_FILTERS, onlyWithPrice: true, sortBy: "price_asc" }).map(
        (e) => e.id
      )
    ).toEqual(["c", "a", "b"])
  })

  it("counts platform as an extra filter and groupBy as an active filter", () => {
    expect(countExtraFilters(DEFAULT_FILTERS)).toBe(0)
    expect(countExtraFilters({ ...DEFAULT_FILTERS, platform: "PC" })).toBe(1)
    expect(countExtraFilters({ ...DEFAULT_FILTERS, platform: "PC", store: "Steam" })).toBe(2)
    expect(hasActiveFilters(DEFAULT_FILTERS)).toBe(false)
    expect(hasActiveFilters({ ...DEFAULT_FILTERS, groupBy: "year_played" })).toBe(true)
  })

  it("filters by automatically derived ownership and legacy fallback", () => {
    const ownershipEntries = [
      entry("owned", "Owned", {
        playthroughs: [{ status: "COMPLETED", isPhysical: true, purchasePrice: 60 }],
      }),
      entry("digital", "Digital", {
        playthroughs: [{ status: "COMPLETED", isPhysical: false, purchasePrice: 30 }],
      }),
      entry("sold", "Sold", {
        playthroughs: [{ status: "COMPLETED", isPhysical: true, purchasePrice: 60, salePrice: 25 }],
      }),
      entry("plan", "Plan", {
        playthroughs: [{ status: "PLAYING", includedInPlan: true }],
      }),
      entry("legacy", "Legacy", {
        ownership: "BORROWED",
        playthroughs: [{ status: "COMPLETED" }],
      }),
      entry("none", "None", { playthroughs: [{ status: "NOT_STARTED" }] }),
    ]

    const idsFor = (ownership: "OWNED" | "DOWNLOADED" | "SOLD" | "SUBSCRIPTION" | "BORROWED") =>
      filterAndSort(ownershipEntries, { ...DEFAULT_FILTERS, ownership }).map((e) => e.id)

    expect(idsFor("OWNED")).toEqual(["owned"])
    expect(idsFor("DOWNLOADED")).toEqual(["digital"])
    expect(idsFor("SOLD")).toEqual(["sold"])
    expect(idsFor("SUBSCRIPTION")).toEqual(["plan"])
    expect(idsFor("BORROWED")).toEqual(["legacy"])
  })
})

describe("groupEntries", () => {
  it("groups by my_rating descending with unrated last", () => {
    const entries = [
      entry("1", "Unrated"),
      entry("2", "Three", { playthroughs: [{ status: "COMPLETED", rating: 3 }] }),
      entry("3", "Five", { playthroughs: [{ status: "COMPLETED", rating: 5 }] }),
      entry("4", "AvgFourPointFive", {
        playthroughs: [
          { status: "COMPLETED", rating: 5 },
          { status: "COMPLETED", rating: 4 },
        ],
      }),
    ]
    const groups = groupEntries(entries, "my_rating")
    expect(groups.map((g) => ({ key: g.key, ids: g.entries.map((e) => e.id) }))).toEqual([
      { key: "rating-5", ids: ["3", "4"] },
      { key: "rating-3", ids: ["2"] },
      { key: "empty", ids: ["1"] },
    ])
  })

  it("groups by igdb_rating in 10-point bands descending with 100 in 90–100", () => {
    const entries = [
      entry("1", "Perfect", { game: { id: "1", title: "Perfect", coverUrl: null, igdbRating: 100 } }),
      entry("2", "Great", { game: { id: "2", title: "Great", coverUrl: null, igdbRating: 92 } }),
      entry("3", "Good", { game: { id: "3", title: "Good", coverUrl: null, igdbRating: 80 } }),
      entry("4", "Mid", { game: { id: "4", title: "Mid", coverUrl: null, igdbRating: 79 } }),
      entry("5", "Low", { game: { id: "5", title: "Low", coverUrl: null, igdbRating: 5 } }),
      entry("6", "None", { game: { id: "6", title: "None", coverUrl: null, igdbRating: null } }),
    ]
    const groups = groupEntries(entries, "igdb_rating")
    expect(groups.map((g) => ({ label: g.label ?? g.kind, ids: g.entries.map((e) => e.id) }))).toEqual([
      { label: "90–100", ids: ["1", "2"] },
      { label: "80–89", ids: ["3"] },
      { label: "70–79", ids: ["4"] },
      { label: "0–9", ids: ["5"] },
      { label: "empty", ids: ["6"] },
    ])
  })

  it("groups by platform alphabetically and duplicates games played on multiple platforms", () => {
    const entries = [
      entry("1", "Hades", {
        playthroughs: [
          { status: "COMPLETED", platform: "Switch" },
          { status: "PLAYING", platform: "PC" },
          { status: "COMPLETED", platform: "PC" },
        ],
      }),
      entry("2", "Celeste", { playthroughs: [{ status: "COMPLETED", platform: "PC" }] }),
      entry("3", "Wishlist"),
    ]
    const groups = groupEntries(entries, "platform")
    expect(groups.map((g) => ({ label: g.label ?? g.kind, ids: g.entries.map((e) => e.id) }))).toEqual([
      { label: "PC", ids: ["1", "2"] },
      { label: "Switch", ids: ["1"] },
      { label: "empty", ids: ["3"] },
    ])

    const filteredGroups = groupEntries(entries, "platform", { platformFilter: "Switch" })
    expect(filteredGroups.map((g) => ({ label: g.label ?? g.kind, ids: g.entries.map((e) => e.id) }))).toEqual([
      { label: "Switch", ids: ["1"] },
      { label: "empty", ids: ["2", "3"] },
    ])
  })

  it("groups by year_played descending and duplicates games played across multiple years", () => {
    const entries = [
      entry("1", "MultiYear", {
        playthroughs: [
          { status: "COMPLETED", startDate: "2023-11-10", endDate: "2024-01-05" },
          { status: "COMPLETED", startDate: "2025", endDate: "2025" },
        ],
      }),
      entry("2", "SingleYear", {
        playthroughs: [
          { status: "COMPLETED", startDate: "2024-03-01", endDate: "2024-03-20" },
        ],
      }),
      entry("3", "Undated", {
        playthroughs: [{ status: "PLAYING", platform: "PC" }],
      }),
      entry("4", "OngoingPlaying", {
        playthroughs: [{ status: "PLAYING", startDate: "2024", endDate: null }],
      }),
    ]
    const groups = groupEntries(entries, "year_played", { currentYear: 2026 })
    expect(groups.map((g) => ({ label: g.label ?? g.kind, ids: g.entries.map((e) => e.id) }))).toEqual([
      { label: "2026", ids: ["4"] },
      { label: "2025", ids: ["1", "4"] },
      { label: "2024", ids: ["1", "2", "4"] },
      { label: "2023", ids: ["1"] },
      { label: "empty", ids: ["3"] },
    ])
  })
})

describe("parseDefaultLibraryView", () => {
  it("falls back to DEFAULT_LIBRARY_VIEW for null, primitives, or invalid fields", () => {
    expect(parseDefaultLibraryView(null)).toEqual(DEFAULT_LIBRARY_VIEW)
    expect(parseDefaultLibraryView("bad")).toEqual(DEFAULT_LIBRARY_VIEW)
    expect(
      parseDefaultLibraryView({
        status: "INVALID",
        ownership: "NOPE",
        sortBy: "bogus",
        groupBy: "unknown",
        viewMode: "grid",
        favoritesOnly: "yes",
        onlyWithPrice: 1,
        platform: "   ",
      })
    ).toEqual(DEFAULT_LIBRARY_VIEW)
  })

  it("preserves valid filters, sorting, grouping, and viewMode", () => {
    const parsed = parseDefaultLibraryView({
      status: "PLAYING",
      platform: " Nintendo Switch ",
      store: "Steam",
      plan: ANY_PLAN,
      ownership: "OWNED",
      favoritesOnly: true,
      onlyWithPrice: true,
      sortBy: "rating_desc",
      groupBy: "year_played",
      viewMode: "list",
    })
    expect(parsed).toEqual({
      status: "PLAYING",
      platform: "Nintendo Switch",
      store: "Steam",
      plan: ANY_PLAN,
      ownership: "OWNED",
      favoritesOnly: true,
      onlyWithPrice: true,
      sortBy: "rating_desc",
      groupBy: "year_played",
      viewMode: "list",
    })
    expect(areLibraryViewsEqual(parsed, DEFAULT_LIBRARY_VIEW)).toBe(false)
    expect(areLibraryViewsEqual(parseDefaultLibraryView(null), DEFAULT_LIBRARY_VIEW)).toBe(true)
  })
})
