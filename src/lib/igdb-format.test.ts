import { describe, expect, it } from "vitest"
import {
  extractUniqueNames,
  formatIGDBImageList,
  formatIGDBImageUrl,
  GAME_METADATA_STALE_MS,
  isGameMetadataStale,
  parseIGDBCoreFields,
} from "./igdb-format"

describe("isGameMetadataStale", () => {
  it("returns false for null, undefined, or recent dates", () => {
    expect(isGameMetadataStale(null)).toBe(false)
    expect(isGameMetadataStale(undefined)).toBe(false)
    expect(isGameMetadataStale(new Date())).toBe(false)
  })

  it("returns true when detailsSyncedAt is older than 30 days", () => {
    const oldDate = new Date(Date.now() - GAME_METADATA_STALE_MS - 1000)
    expect(isGameMetadataStale(oldDate)).toBe(true)
  })
})

describe("formatIGDBImageUrl & formatIGDBImageList", () => {
  it("normalizes protocol-relative IGDB thumbnail URLs", () => {
    expect(
      formatIGDBImageUrl("//images.igdb.com/igdb/image/upload/t_thumb/co123.jpg", "t_cover_big")
    ).toBe("https://images.igdb.com/igdb/image/upload/t_cover_big/co123.jpg")
    expect(formatIGDBImageUrl(undefined, "t_cover_big")).toBeNull()
  })

  it("filters missing urls, swaps size, and respects limit", () => {
    const list = formatIGDBImageList(
      [
        { url: "//images.igdb.com/t_thumb/1.jpg" },
        {},
        { url: "//images.igdb.com/t_thumb/2.jpg" },
        { url: "//images.igdb.com/t_thumb/3.jpg" },
      ],
      "t_screenshot_big",
      2
    )
    expect(list).toEqual([
      "https://images.igdb.com/t_screenshot_big/1.jpg",
      "https://images.igdb.com/t_screenshot_big/2.jpg",
    ])
  })
})

describe("extractUniqueNames", () => {
  it("deduplicates and ignores empty entries", () => {
    expect(
      extractUniqueNames([{ name: "PC" }, { name: "PS5" }, { name: "PC" }, {}, null])
    ).toEqual(["PC", "PS5"])
    expect(extractUniqueNames(undefined)).toEqual([])
  })
})

describe("parseIGDBCoreFields", () => {
  it("extracts releaseDate, rounded rating, and big cover URL", () => {
    const parsed = parseIGDBCoreFields({
      first_release_date: 1704067200,
      total_rating: 88.6,
      rating: 80,
      cover: { id: 1, url: "//images.igdb.com/t_thumb/abc.jpg" },
    })

    expect(parsed.releaseDate?.toISOString()).toBe("2024-01-01T00:00:00.000Z")
    expect(parsed.rating).toBe(89)
    expect(parsed.coverUrl).toBe("https://images.igdb.com/t_cover_big_2x/abc.jpg")
  })
})
