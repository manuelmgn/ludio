import { unstable_cache } from "next/cache"
import { prisma } from "@/lib/prisma"
import { getIGDBToken, queryIGDB } from "@/lib/igdb-client"
import { parseIGDBCoreFields } from "@/lib/igdb-format"
import { GAME_CARD_SELECT } from "@/lib/prisma-selects"
import { EXPLORE_GAMES_TAG } from "@/lib/revalidate"

export interface ExploreGameItem {
  id: string
  title: string
  coverUrl: string | null
  firstReleaseDate: string | null
  igdbRating: number | null
}

export interface DiscoverSections {
  trendingGames: ExploreGameItem[]
  nearbyReleases: ExploreGameItem[]
}

interface IGDBDiscoverRawGame {
  id: number
  name: string
  cover?: { id: number; url: string }
  first_release_date?: number
  total_rating?: number
  rating?: number
}

interface IGDBPopularityPrimitive {
  game_id?: number
  value?: number
}

const DISCOVER_SECTION_LIMIT = 12
const RELATED_SECTION_LIMIT = 6
const NEARBY_PAST_DAYS = 30
const NEARBY_FUTURE_DAYS = 45
const IGDB_DISCOVER_FIELDS = "fields id, name, cover.url, first_release_date, total_rating, rating;"

function mapIGDBDiscoverGame(game: IGDBDiscoverRawGame): ExploreGameItem {
  const { releaseDate, rating, coverUrl } = parseIGDBCoreFields(game)
  return {
    id: game.id.toString(),
    title: game.name,
    coverUrl,
    firstReleaseDate: releaseDate ? releaseDate.toISOString() : null,
    igdbRating: rating,
  }
}

/**
 * Fetches "Trending" (IGDB PopScore Visits, popularity_type = 1) and
 * "Nearby Releases" (recent + imminent releases in [-30d, +45d] sorted by
 * hypes desc) in parallel, cached for 6 hours.
 */
export const getCachedIGDBDiscoverSections = unstable_cache(
  async (): Promise<DiscoverSections> => {
    try {
      const token = await getIGDBToken()
      const nowSec = Math.floor(Date.now() / 1000)
      const sinceSec = nowSec - NEARBY_PAST_DAYS * 86_400
      const untilSec = nowSec + NEARBY_FUTURE_DAYS * 86_400

      const [primitivesRes, nearbyRes] = await Promise.all([
        queryIGDB<IGDBPopularityPrimitive>(
          "popularity_primitives",
          token,
          "fields game_id, value; where popularity_type = 1; sort value desc; limit 40;"
        ),
        queryIGDB<IGDBDiscoverRawGame>(
          "games",
          token,
          `${IGDB_DISCOVER_FIELDS} where first_release_date >= ${sinceSec} & first_release_date <= ${untilSec} & cover != null & version_parent = null & hypes >= 5; sort hypes desc; limit 24;`
        ),
      ])

      let trendingGames: ExploreGameItem[] = []
      if (primitivesRes.ok && primitivesRes.data.length > 0) {
        const orderedIds = Array.from(
          new Set(
            primitivesRes.data
              .map((p) => p.game_id)
              .filter((id): id is number => typeof id === "number" && id > 0)
          )
        )

        if (orderedIds.length > 0) {
          const trendingRes = await queryIGDB<IGDBDiscoverRawGame>(
            "games",
            token,
            `${IGDB_DISCOVER_FIELDS} where id = (${orderedIds.join(",")}) & cover != null & (total_rating_count >= 3 | hypes >= 5); limit 40;`
          )

          if (trendingRes.ok) {
            const byId = new Map(trendingRes.data.map((g) => [g.id, g]))
            trendingGames = orderedIds
              .map((id) => byId.get(id))
              .filter((g): g is IGDBDiscoverRawGame => Boolean(g && g.name))
              .slice(0, DISCOVER_SECTION_LIMIT)
              .map(mapIGDBDiscoverGame)
          }
        }
      }

      const trendingIds = new Set(trendingGames.map((g) => g.id))

      const nearbyReleases = (nearbyRes.ok ? nearbyRes.data : [])
        .filter((g) => g.id && g.name && !trendingIds.has(g.id.toString()))
        .slice(0, DISCOVER_SECTION_LIMIT)
        .map(mapIGDBDiscoverGame)

      return { trendingGames, nearbyReleases }
    } catch (error) {
      console.error("[getCachedIGDBDiscoverSections] Error:", error)
      return { trendingGames: [], nearbyReleases: [] }
    }
  },
  ["igdb-discover-sections"],
  { revalidate: 21_600, tags: [EXPLORE_GAMES_TAG] }
)

/**
 * Local DB games discovered via past searches, excluding anything already in
 * the user's library or already shown in the upper Discover sections.
 */
export async function getRelatedSearchGames(
  userId: string,
  excludeIds: string[] = []
): Promise<ExploreGameItem[]> {
  const games = await prisma.game.findMany({
    where: {
      igdbRating: { not: null },
      libraryEntries: { none: { userId } },
      ...(excludeIds.length > 0 ? { id: { notIn: excludeIds } } : {}),
    },
    orderBy: [{ igdbRating: "desc" }, { createdAt: "desc" }],
    take: RELATED_SECTION_LIMIT,
    select: GAME_CARD_SELECT,
  })

  return games.map((g) => ({
    ...g,
    firstReleaseDate: g.firstReleaseDate ? g.firstReleaseDate.toISOString() : null,
  }))
}
