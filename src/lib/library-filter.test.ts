import { describe, expect, it } from "vitest"
import { DEFAULT_FILTERS, filterAndSort, type LibraryEntryWithDetails } from "./library-filter"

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

  it("filters by effective status including wishlist", () => {
    expect(filterAndSort(entries, { ...DEFAULT_FILTERS, status: "WISH" }).map((e) => e.id)).toEqual(["3"])
    expect(filterAndSort(entries, { ...DEFAULT_FILTERS, status: "ON_HOLD" }).map((e) => e.id)).toEqual(["1"])
  })

  it("filters favorites and platform", () => {
    expect(filterAndSort(entries, { ...DEFAULT_FILTERS, favoritesOnly: true }).map((e) => e.id)).toEqual(["1"])
    expect(filterAndSort(entries, { ...DEFAULT_FILTERS, platform: "PC" }).map((e) => e.id)).toEqual(["2"])
  })

  it("sorts by derived rating", () => {
    expect(filterAndSort(entries, { ...DEFAULT_FILTERS, sortBy: "rating_desc" }).map((e) => e.id)).toEqual(["1", "2", "3"])
  })
})
