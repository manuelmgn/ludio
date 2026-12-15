import { cache } from "react"
import { prisma } from "@/lib/prisma"
import { getEffectiveStatus, type LibraryStatusKey } from "@/lib/game-utils"
import { LATEST_PLAYTHROUGH_SELECT } from "@/lib/prisma-selects"

export interface LibraryCounts {
  total: number
  byStatus: Partial<Record<LibraryStatusKey, number>>
}

/** Per-request memoized library size and number of games per effective status. */
export const getLibraryCounts = cache(async (userId: string): Promise<LibraryCounts> => {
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
})
