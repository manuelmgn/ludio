import { beforeEach, describe, expect, it, vi } from "vitest"

const headersMock = vi.hoisted(() => vi.fn())

vi.mock("next/headers", () => ({
  headers: headersMock,
}))

import { rateLimit } from "./rate-limit"

function makeHeaders(map: Record<string, string>) {
  return {
    get: (name: string) => map[name.toLowerCase()] ?? null,
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  headersMock.mockResolvedValue(makeHeaders({ "x-real-ip": "203.0.113.10" }))
})

describe("rateLimit", () => {
  it("allows requests within the limit and blocks once exceeded", async () => {
    const scope = `test-limit-${Date.now()}`
    const first = await rateLimit(scope, 2, 60_000)
    const second = await rateLimit(scope, 2, 60_000)
    const third = await rateLimit(scope, 2, 60_000)

    expect(first).toEqual({ allowed: true, retryAfterSeconds: 0 })
    expect(second).toEqual({ allowed: true, retryAfterSeconds: 0 })
    expect(third.allowed).toBe(false)
    expect(third.retryAfterSeconds).toBeGreaterThanOrEqual(1)
  })

  it("uses the right-most x-forwarded-for hop when x-real-ip is absent", async () => {
    const scope = `test-xff-${Date.now()}`
    headersMock.mockResolvedValue(
      makeHeaders({ "x-forwarded-for": "198.51.100.1, 198.51.100.2" })
    )
    expect((await rateLimit(scope, 1, 60_000)).allowed).toBe(true)

    // Spoofing the left-most IP must not bypass the limiter for the same proxy hop
    headersMock.mockResolvedValue(
      makeHeaders({ "x-forwarded-for": "192.0.2.99, 198.51.100.2" })
    )
    expect((await rateLimit(scope, 1, 60_000)).allowed).toBe(false)
  })
})
