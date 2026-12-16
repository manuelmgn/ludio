import { describe, expect, it, vi } from "vitest"

vi.mock("next/cache", () => ({
  unstable_cache: (cb: () => unknown) => cb,
}))
vi.mock("@/lib/prisma", () => ({ prisma: {} }))

import { getDiscoverRefreshSlot } from "./explore-games"

describe("getDiscoverRefreshSlot", () => {
  const tz = "Europe/Madrid"

  it("stays on previous day's 15:00 slot before 07:00", () => {
    expect(getDiscoverRefreshSlot(new Date("2026-12-16T06:59:00+01:00"), tz)).toBe(
      "2026-12-15T15:00"
    )
    expect(getDiscoverRefreshSlot(new Date("2026-01-01T00:00:00+01:00"), tz)).toBe(
      "2025-12-31T15:00"
    )
  })

  it("switches to the 07:00 slot from 07:00 until 14:59", () => {
    expect(getDiscoverRefreshSlot(new Date("2026-12-16T07:00:00+01:00"), tz)).toBe(
      "2026-12-16T07:00"
    )
    expect(getDiscoverRefreshSlot(new Date("2026-12-16T14:59:59+01:00"), tz)).toBe(
      "2026-12-16T07:00"
    )
  })

  it("switches to the 15:00 slot from 15:00 until 23:59", () => {
    expect(getDiscoverRefreshSlot(new Date("2026-12-16T15:00:00+01:00"), tz)).toBe(
      "2026-12-16T15:00"
    )
    expect(getDiscoverRefreshSlot(new Date("2026-12-16T23:59:59+01:00"), tz)).toBe(
      "2026-12-16T15:00"
    )
  })

  it("handles DST transition mornings safely", () => {
    // Spring forward day in Europe/Madrid (2026-03-29)
    expect(getDiscoverRefreshSlot(new Date("2026-03-29T05:30:00+02:00"), tz)).toBe(
      "2026-03-28T15:00"
    )
    expect(getDiscoverRefreshSlot(new Date("2026-03-29T07:00:00+02:00"), tz)).toBe(
      "2026-03-29T07:00"
    )
  })
})
