import { describe, expect, it } from "vitest"
import { authConfig } from "./auth.config"

interface AuthorizedInput {
  auth: { user?: unknown } | null
  request: { nextUrl: URL }
}

function callAuthorized(pathname: string, loggedIn: boolean) {
  const authorized = authConfig.callbacks?.authorized as (
    input: AuthorizedInput
  ) => boolean | Response
  return authorized({
    auth: loggedIn ? { user: { id: "u1" } } : null,
    request: { nextUrl: new URL(`http://localhost${pathname}`) },
  })
}

describe("authorized callback", () => {
  it("allows PWA support routes without a session", () => {
    expect(callAuthorized("/offline", false)).toBe(true)
    expect(callAuthorized("/sw.js", false)).toBe(true)
    expect(callAuthorized("/pwa/splash", false)).toBe(true)
  })

  it("redirects logged-in users away from auth pages", () => {
    const res = callAuthorized("/login", true)
    expect(res).toBeInstanceOf(Response)
    expect((res as Response).status).toBe(302)
    expect((res as Response).headers.get("location")).toContain("/dashboard")

    expect(callAuthorized("/register", true)).toBeInstanceOf(Response)
  })

  it("lets anonymous users reach auth pages", () => {
    expect(callAuthorized("/login", false)).toBe(true)
    expect(callAuthorized("/register", false)).toBe(true)
  })

  it("blocks anonymous users from protected pages", () => {
    expect(callAuthorized("/dashboard", false)).toBe(false)
    expect(callAuthorized("/library", false)).toBe(false)
    expect(callAuthorized("/games/123", false)).toBe(false)
  })

  it("lets logged-in users reach protected pages", () => {
    expect(callAuthorized("/dashboard", true)).toBe(true)
    expect(callAuthorized("/library", true)).toBe(true)
    expect(callAuthorized("/games/123/journal", true)).toBe(true)
  })
})
