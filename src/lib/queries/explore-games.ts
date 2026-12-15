import { unstable_cache } from "next/cache"
import { prisma } from "@/lib/prisma"
import { GAME_CARD_SELECT } from "@/lib/prisma-selects"
import { EXPLORE_GAMES_TAG } from "@/lib/revalidate"

export interface CachedExploreGame {
  id: string
  title: string
  coverUrl: string | null
  firstReleaseDate: string | null
  igdbRating: number | null
}

/** Shared Explore grid games cached across users for 10 minutes. */
export const getCachedExploreGames = unstable_cache(
  async (): Promise<CachedExploreGame[]> => {
    const games = await prisma.game.findMany({
      where: { igdbRating: { not: null } },
      orderBy: [{ igdbRating: "desc" }, { createdAt: "desc" }],
      take: 12,
      select: GAME_CARD_SELECT,
    })
    return games.map((g) => ({
      ...g,
      firstReleaseDate: g.firstReleaseDate ? g.firstReleaseDate.toISOString() : null,
    }))
  },
  ["explore-games"],
  { revalidate: 600, tags: [EXPLORE_GAMES_TAG] }
)
