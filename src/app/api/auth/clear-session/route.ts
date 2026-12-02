import { NextRequest, NextResponse } from "next/server"

const KNOWN_SESSION_COOKIES = [
  "authjs.session-token",
  "__Secure-authjs.session-token",
  "next-auth.session-token",
  "__Secure-next-auth.session-token",
]

function isSessionCookie(name: string): boolean {
  return (
    name.includes("authjs.session-token") ||
    name.includes("next-auth.session-token")
  )
}

/**
 * Clears stale or orphaned Auth.js session cookies (e.g. after a database reset
 * or user deletion) and redirects cleanly to `/login` so middleware never enters
 * a `/dashboard` <-> `/login` redirect loop.
 */
export function GET(request: NextRequest) {
  const response = new NextResponse(null, {
    status: 307,
    headers: {
      Location: "/login?session=expired",
      "Cache-Control": "no-store",
    },
  })

  const namesToClear = new Set<string>(KNOWN_SESSION_COOKIES)
  for (const cookie of request.cookies.getAll()) {
    if (isSessionCookie(cookie.name)) {
      namesToClear.add(cookie.name)
    }
  }

  for (const name of namesToClear) {
    const isSecure = name.startsWith("__Secure-") || name.startsWith("__Host-")
    response.cookies.set(name, "", {
      path: "/",
      maxAge: 0,
      expires: new Date(0),
      httpOnly: true,
      sameSite: "lax",
      secure: isSecure,
    })
  }

  return response
}
