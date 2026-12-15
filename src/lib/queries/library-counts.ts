import { cache } from "react"
import { unstable_cache } from "next/cache"
import { prisma } from "@/lib/prisma"
import { getEffectiveStatus, type LibraryStatusKey } from "@/lib/game-utils"
import { LATEST_PLAYTHROUGH_SELECT } from "@/lib/prisma-selects"
import { userLibraryTag } from "@/lib/revalidate"

export interface LibraryCounts {
  total: number
  byStatus: Partial<Record<LibraryStatusKey, number>>
}

async function fetchLibraryCounts(userId: string): Promise<LibraryCounts> {
  const entries = await prisma.libraryEntry.findMany({
    where: { userId },
    select: { playthroughs: LATEST_PLAYTHROUGH_SELECT },
  })
  const byStatus: LibraryCounts["byStatus"] = {}
  for (const entry of entries) {
    const status = getEffectiveStatus(entry.playthroughs)
    byStatus[status] = (byStatus[status] ?? 0) + 1
  }
  return { total: entries.length, byStatus }
}

/**
 * Per-user cached library size & status breakdown (Data Cache with tag invalidation
 * + per-request React `cache()` deduplication).
 */
export const getLibraryCounts = cache((userId: string): Promise<LibraryCounts> =>
  unstable_cache(() => fetchLibraryCounts(userId), ["library-counts", userId], {
    revalidate: 120,
    tags: [userLibraryTag(userId)],
  })()
)
