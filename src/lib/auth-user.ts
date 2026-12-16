import { cache } from "react"
import { redirect } from "next/navigation"
import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"

const getSession = cache(() => auth())

/**
 * Returns the currently authenticated database user, or null if not logged in.
 * Memoized per request via React `cache` to avoid duplicate session/DB lookups.
 * The JWT carries the user id; there are intentionally no name/email fallbacks
 * (those could map a stale token to the wrong account).
 */
export const getAuthenticatedUser = cache(async () => {
  const session = await getSession()
  if (!session?.user?.id) {
    return null
  }

  return prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      username: true,
      displayName: true,
      email: true,
      avatarUrl: true,
      theme: true,
      language: true,
      defaultLibraryView: true,
      createdAt: true,
    },
  })
})

/**
 * Requires an authenticated user in Server Components.
 * - If no JWT session exists, redirects to `/login`.
 * - If a JWT session exists but the user no longer exists in the database
 *   (e.g. after a DB reset or account deletion), redirects to
 *   `/api/auth/clear-session` to clear the stale cookie and avoid a
 *   `/dashboard` <-> `/login` redirect loop.
 */
export async function requireAuthenticatedUser() {
  const session = await getSession()
  if (!session?.user?.id) {
    redirect("/login")
  }

  const user = await getAuthenticatedUser()
  if (!user) {
    redirect("/api/auth/clear-session")
  }
  return user
}
