import { prisma } from "@/lib/prisma"
import { sortAlphabetically, sortByNameAlphabetically } from "@/lib/game-utils"

export interface UserCatalogOption {
  id: string
  name: string
  isDefault: boolean
}

export interface UserCatalogData {
  customPlatforms: { id: string; name: string }[]
  customPlatformNames: string[]
  stores: UserCatalogOption[]
  plans: UserCatalogOption[]
}

/**
 * Fetches a user's custom platforms plus accessible stores and subscription plans
 * (global defaults + user-owned) in a single parallel batch with minimal columns.
 */
export async function getUserCatalogOptions(userId: string): Promise<UserCatalogData> {
  const [customPlatforms, stores, plans] = await Promise.all([
    prisma.customPlatform.findMany({
      where: { userId },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.store.findMany({
      where: { OR: [{ isDefault: true }, { userId }] },
      select: { id: true, name: true, isDefault: true },
      orderBy: { name: "asc" },
    }),
    prisma.plan.findMany({
      where: { OR: [{ isDefault: true }, { userId }] },
      select: { id: true, name: true, isDefault: true },
      orderBy: { name: "asc" },
    }),
  ])

  const sortedPlatforms = sortByNameAlphabetically(customPlatforms)

  return {
    customPlatforms: sortedPlatforms,
    customPlatformNames: sortAlphabetically(sortedPlatforms.map((p) => p.name)),
    stores: sortByNameAlphabetically(stores),
    plans: sortByNameAlphabetically(plans),
  }
}
