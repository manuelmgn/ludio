import { cache } from "react"
import { redirect } from "next/navigation"
import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"

/**
 * Returns the currently authenticated database user, or null if not logged in.
 * Memoized per request via React `cache` to avoid duplicate session/DB lookups.
 * The JWT carries the user id; there are intentionally no name/email fallbacks
 * (those could map a stale token to the wrong account).
 */
export const getAuthenticatedUser = cache(async () => {
  const session = await auth()
  if (!session?.user?.id) {
    return null
  }

  return prisma.user.findUnique({
    where: { id: session.user.id },
  })
})

/**
 * Requires an authenticated user in Server Components; redirects to `/login` otherwise.
 */
export async function requireAuthenticatedUser() {
  const user = await getAuthenticatedUser()
  if (!user) {
    redirect("/login")
  }
  return user
}
