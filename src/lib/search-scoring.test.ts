import { describe, expect, it } from "vitest"
import {
  evaluateGameRelevance,
  getQueryVariants,
  matchesAcronym,
  normalizeText,
  scoreTextMatch,
  type IGDBGame,
} from "./search-scoring"

describe("normalizeText", () => {
  it("lowercases, strips accents and punctuation", () => {
    expect(normalizeText("Pokémon: Édición!")).toBe("pokemon edicion")
  })

  it("removes apostrophes without leaving spaces", () => {
    expect(normalizeText("Demon's Souls")).toBe("demons souls")
  })

  it("collapses whitespace", () => {
    expect(normalizeText("  Grand   Theft   Auto  ")).toBe("grand theft auto")
  })
})

describe("getQueryVariants", () => {
  it("includes the unaccented variant", () => {
    expect(getQueryVariants("Pokémon")).toContain("Pokemon")
  })

  it("expands pokemon queries with the accented form", () => {
    const variants = getQueryVariants("pokemon")
    expect(variants).toContain("Pokémon")
    expect(variants).toContain("Pokemon")
  })

  it("filters variants shorter than 2 characters", () => {
    expect(getQueryVariants("a b")).toEqual(["a b"])
  })
})

describe("matchesAcronym", () => {
  it("matches initials of multi-word titles", () => {
    expect(matchesAcronym("grand theft auto", "gta")).toBe(true)
    expect(matchesAcronym("the legend of zelda breath of the wild", "botw")).toBe(true)
  })

  it("rejects non-alphanumeric or wrong-length queries", () => {
    expect(matchesAcronym("grand theft auto", "g-t-a")).toBe(false)
    expect(matchesAcronym("grand theft auto", "g")).toBe(false)
    expect(matchesAcronym("grand theft auto", "gtatoolong")).toBe(false)
  })

  it("rejects when the acronym has more letters than words", () => {
    expect(matchesAcronym("grand theft", "gta")).toBe(false)
  })
})

describe("scoreTextMatch", () => {
  it("scores exact matches highest and marks them exact", () => {
    const m = scoreTextMatch("zelda", "zelda", ["zelda"], "zelda")
    expect(m.score).toBe(1000)
    expect(m.isExact).toBe(true)
    expect(m.strong).toBe(true)
  })

  it("matches a contiguous whole-word phrase", () => {
    const m = scoreTextMatch(
      "the legend of zelda ocarina of time",
      "zelda",
      ["zelda"],
      "zelda"
    )
    expect(m.strong).toBe(true)
    expect(m.score).toBeGreaterThanOrEqual(1000)
  })

  it("awards a starting bonus when the title begins with the query", () => {
    const m = scoreTextMatch("zelda breath of the wild", "zelda", ["zelda"], "zelda")
    expect(m.score).toBe(1120)
  })

  it("matches all query words as whole words when not contiguous", () => {
    const m = scoreTextMatch(
      "zelda master ocarina",
      "zelda ocarina",
      ["zelda", "ocarina"],
      "zeldaocarina"
    )
    expect(m.score).toBe(950)
  })

  it("prefers the contiguous phrase rule over whole-word matching", () => {
    const m = scoreTextMatch(
      "zelda ocarina of time",
      "zelda ocarina",
      ["zelda", "ocarina"],
      "zeldaocarina"
    )
    expect(m.score).toBe(1120)
  })

  it("matches acronym queries like gta", () => {
    const m = scoreTextMatch("grand theft auto", "gta", ["gta"], "gta")
    expect(m.score).toBe(900)
    expect(m.strong).toBe(true)
  })

  it("returns 0 for mid-word substring false positives", () => {
    const m = scoreTextMatch("eggtastic", "gta", ["gta"], "gta")
    expect(m.score).toBe(0)
    expect(m.strong).toBe(false)
  })
})

function makeGame(overrides: Partial<IGDBGame> = {}): IGDBGame {
  return {
    id: 1,
    name: "Grand Theft Auto V",
    total_rating_count: 100,
    total_rating: 90,
    game_type: 0,
    cover: { id: 1, url: "//images.igdb.com/t_cover_big/x.jpg" },
    ...overrides,
  }
}

describe("evaluateGameRelevance", () => {
  it("keeps strong matches and scores main games above mods", () => {
    const main = evaluateGameRelevance(makeGame(), "gta", false)
    const mod = evaluateGameRelevance(makeGame({ game_type: 5 }), "gta", false)
    expect(main.keep).toBe(true)
    expect(mod.score).toBeLessThan(main.score)
  })

  it("drops non-strong matches when not coming from the search endpoint", () => {
    const result = evaluateGameRelevance(
      makeGame({ name: "Eggtastic Adventure" }),
      "gta",
      false
    )
    expect(result.keep).toBe(false)
  })

  it("gives a base text score to weak matches from the search endpoint", () => {
    const result = evaluateGameRelevance(
      makeGame({ name: "Eggtastic Adventure" }),
      "gta",
      true
    )
    expect(result.keep).toBe(true)
    expect(result.score).toBeGreaterThan(0)
  })

  it("demotes special editions below their parent game", () => {
    const base = evaluateGameRelevance(makeGame(), "grand theft auto", false)
    const edition = evaluateGameRelevance(
      makeGame({ version_parent: 42 }),
      "grand theft auto",
      false
    )
    expect(edition.score).toBeLessThan(base.score)
  })

  it("matches through alternative names and acronyms", () => {
    const result = evaluateGameRelevance(
      makeGame({
        name: "Grand Theft Auto V",
        alternative_names: [{ id: 1, name: "GTA V" }],
      }),
      "gta v",
      false
    )
    expect(result.keep).toBe(true)
  })
})
