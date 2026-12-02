import { describe, it, expect } from "vitest"
import { NextRequest } from "next/server"
import { GET } from "./route"

describe("GET /api/auth/clear-session", () => {
  it("redirects to /login?session=expired with no-store and expires session cookies", () => {
    const req = new NextRequest("http://localhost:5020/api/auth/clear-session", {
      headers: {
        cookie:
          "authjs.session-token=stale-jwt; authjs.session-token.0=chunk0; other_cookie=keep",
      },
    })

    const res = GET(req)

    expect(res.status).toBe(307)
    expect(res.headers.get("location")).toBe("/login?session=expired")
    expect(res.headers.get("cache-control")).toBe("no-store")

    const setCookies = res.headers.getSetCookie()
    expect(setCookies.some((c) => c.startsWith("authjs.session-token=;"))).toBe(true)
    expect(setCookies.some((c) => c.startsWith("authjs.session-token.0=;"))).toBe(true)
    expect(
      setCookies.some((c) => c.startsWith("__Secure-authjs.session-token=;"))
    ).toBe(true)
    expect(setCookies.some((c) => c.startsWith("other_cookie="))).toBe(false)
  })
})
