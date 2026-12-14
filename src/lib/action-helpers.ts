import { getAuthenticatedUser } from "@/lib/auth-user"
import { prisma } from "@/lib/prisma"

export const UNAUTHENTICATED_ERROR = "Debes iniciar sesión."

/**
 * Verifies the caller is authenticated in a Server Action.
 * Delegates to `getAuthenticatedUser()` so request-level memoization and test mocks work seamlessly.
 */
export async function requireActionUser() {
  const user = await getAuthenticatedUser()
  if (!user) {
    return {
      ok: false as const,
      error: UNAUTHENTICATED_ERROR,
    }
  }
  return { ok: true as const, user }
}

/**
 * Verifies that a `LibraryEntry` exists and belongs to the authenticated user.
 */
export async function verifyOwnedLibraryEntry(
  libraryEntryId: string,
  userId: string,
  forbiddenError: string
) {
  const entry = await prisma.libraryEntry.findUnique({
    where: { id: libraryEntryId },
    select: { userId: true, gameId: true },
  })

  if (!entry || entry.userId !== userId) {
    return { ok: false as const, error: forbiddenError }
  }

  return { ok: true as const, entry }
}

/**
 * Standardized rate-limit error payload shared across auth and account actions.
 */
export function rateLimitError(retryAfterSeconds: number) {
  return {
    errorCode: "RATE_LIMITED" as const,
    retryAfterSeconds,
    error: `Demasiados intentos. Téntao de novo en ${retryAfterSeconds}s.`,
  }
}
