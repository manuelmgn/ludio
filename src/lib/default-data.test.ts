import { describe, expect, it } from "vitest"
import {
  DEFAULT_DIGITAL_STORES,
  DEFAULT_PHYSICAL_STORES,
  DEFAULT_PLANS,
  DEFAULT_STORES,
  isDefaultDigitalStore,
} from "./default-data"

describe("default stores and plans", () => {
  it("splits default stores into 12 physical and 9 digital stores", () => {
    expect(DEFAULT_PHYSICAL_STORES).toEqual([
      "AliExpress",
      "Amazon",
      "Carrefour",
      "Cash Converters",
      "CeX",
      "eBay",
      "El Corte Inglés",
      "FNAC",
      "GAME",
      "MediaMarkt",
      "Vinted",
      "Wallapop",
    ])
    expect(DEFAULT_DIGITAL_STORES).toEqual([
      "App Store",
      "Epic Games Store",
      "GOG",
      "Humble Bundle",
      "Nintendo eShop",
      "Play Store",
      "PS Store",
      "Steam",
      "Xbox Store",
    ])
    expect(DEFAULT_STORES).toHaveLength(21)
    expect(new Set(DEFAULT_STORES)).toEqual(
      new Set([...DEFAULT_PHYSICAL_STORES, ...DEFAULT_DIGITAL_STORES])
    )
  })

  it("keeps Apple Arcade in default plans", () => {
    expect(DEFAULT_PLANS).toContain("Apple Arcade")
  })

  it("detects default digital stores case-insensitively and ignores physical/custom stores", () => {
    expect(isDefaultDigitalStore("Steam")).toBe(true)
    expect(isDefaultDigitalStore("  steam  ")).toBe(true)
    expect(isDefaultDigitalStore("app store")).toBe(true)
    expect(isDefaultDigitalStore("Play Store")).toBe(true)
    expect(isDefaultDigitalStore("FNAC")).toBe(false)
    expect(isDefaultDigitalStore("Mi tenda local")).toBe(false)
    expect(isDefaultDigitalStore("")).toBe(false)
    expect(isDefaultDigitalStore(null)).toBe(false)
    expect(isDefaultDigitalStore(undefined)).toBe(false)
  })
})
