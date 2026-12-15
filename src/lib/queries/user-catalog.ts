import { cache } from "react"
import { unstable_cache } from "next/cache"
import { prisma } from "@/lib/prisma"
import { sortAlphabetically, sortByNameAlphabetically } from "@/lib/game-utils"
import { userCatalogTag } from "@/lib/revalidate"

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

async function fetchUserCatalogOptions(userId: string): Promise<UserCatalogData> {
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

  return {
    customPlatforms,
    customPlatformNames: sortAlphabetically(customPlatforms.map((p) => p.name)),
    stores: sortByNameAlphabetically(stores),
    plans: sortByNameAlphabetically(plans),
  }
}

/**
 * Fetches a user's custom platforms, stores, and subscription plans with Next.js Data Cache
 * (tag-invalidated on settings mutations) + per-request React `cache()` deduplication.
 */
export const getUserCatalogOptions = cache((userId: string): Promise<UserCatalogData> =>
  unstable_cache(() => fetchUserCatalogOptions(userId), ["user-catalog", userId], {
    revalidate: 300,
    tags: [userCatalogTag(userId)],
  })()
)

export const getUserCompanions = cache(async (userId: string): Promise<string[]> => {
  const companions = await prisma.companion.findMany({
    where: { userId },
    select: { name: true },
    orderBy: [{ playthroughs: { _count: "desc" } }, { name: "asc" }],
  })
  return companions.map((companion) => companion.name)
})
