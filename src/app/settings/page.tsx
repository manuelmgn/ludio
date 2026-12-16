import { requireAuthenticatedUser } from "@/lib/auth-user"
import { OWNERSHIP_ORDER, sortAlphabetically } from "@/lib/game-utils"
import { parseDefaultLibraryView } from "@/lib/library-filter"
import { prisma } from "@/lib/prisma"
import { getUserCatalogOptions } from "@/lib/queries/user-catalog"
import { SettingsClient } from "./SettingsClient"

export const dynamic = "force-dynamic"

export default async function SettingsPage() {
  const user = await requireAuthenticatedUser()
  const [{ customPlatforms, customPlatformNames, stores, plans }, usedPlatforms] = await Promise.all([
    getUserCatalogOptions(user.id),
    prisma.playthrough.findMany({
      where: { libraryEntry: { userId: user.id } },
      select: { platform: true },
      distinct: ["platform"],
    }),
  ])

  const platformSet = new Set<string>(customPlatformNames)
  for (const row of usedPlatforms) {
    const trimmed = row.platform.trim()
    if (trimmed) platformSet.add(trimmed)
  }

  return (
    <SettingsClient
      initialProfile={{
        username: user.username,
        displayName: user.displayName ?? "",
        email: user.email,
        avatarUrl: user.avatarUrl ?? null,
      }}
      initialPlatforms={customPlatforms}
      initialStores={stores}
      initialPlans={plans}
      initialDefaultLibraryView={parseDefaultLibraryView(user.defaultLibraryView)}
      libraryFilterOptions={{
        platforms: sortAlphabetically(Array.from(platformSet)),
        stores: stores.map((s) => s.name),
        plans: plans.map((p) => p.name),
        hasAnyPlan: true,
        ownerships: [...OWNERSHIP_ORDER],
      }}
    />
  )
}
