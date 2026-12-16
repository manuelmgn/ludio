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
const DISCOVER_SLOT_HOURS = [7, 15] as const
const DISCOVER_CACHE_TTL_SECONDS = 60 * 60 * 24 // 24h (> max 16h between 15:00 and 07:00)
const DEFAULT_DISCOVER_TIMEZONE = "Europe/Madrid"
const IGDB_DISCOVER_FIELDS = "fields id, name, cover.url, first_release_date, total_rating, rating;"

let lastGoodDiscoverSections: DiscoverSections | null = null

function getLocalDateParts(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date)

  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? ""

  return {
    dateKey: `${get("year")}-${get("month")}-${get("day")}`,
    hour: Number(get("hour")),
  }
}

/**
 * Returns the active daily refresh slot key ("YYYY-MM-DDT07:00" or
 * "YYYY-MM-DDT15:00") so IGDB Discover sections refresh only at 07:00 and 15:00.
 */
export function getDiscoverRefreshSlot(
  now: Date = new Date(),
  timeZone: string = process.env.EXPLORE_TIMEZONE || process.env.TZ || DEFAULT_DISCOVER_TIMEZONE
): string {
  const { dateKey, hour } = getLocalDateParts(now, timeZone)
  const [morningHour, afternoonHour] = DISCOVER_SLOT_HOURS

  if (hour >= afternoonHour) {
    return `${dateKey}T${String(afternoonHour).padStart(2, "0")}:00`
  }
  if (hour >= morningHour) {
    return `${dateKey}T${String(morningHour).padStart(2, "0")}:00`
  }

  // Before 07:00: still in yesterday's 15:00 slot (subtracting 12h is DST-safe).
  const yesterday = getLocalDateParts(new Date(now.getTime() - 12 * 60 * 60 * 1000), timeZone)
  return `${yesterday.dateKey}T${String(afternoonHour).padStart(2, "0")}:00`
}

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

async function fetchIGDBDiscoverSections(): Promise<DiscoverSections> {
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

  if (!primitivesRes.ok && !nearbyRes.ok) {
    throw new Error("IGDB discover requests failed")
  }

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

  if (trendingGames.length === 0 && nearbyReleases.length === 0) {
    throw new Error("IGDB discover returned no games")
  }

  const result = { trendingGames, nearbyReleases }
  lastGoodDiscoverSections = result
  return result
}

/**
 * Fetches "Trending" (IGDB PopScore Visits, popularity_type = 1) and
 * "Nearby Releases" (recent + imminent releases in [-30d, +45d] sorted by
 * hypes desc), cached per 07:00 / 15:00 daily slot so IGDB is only called
 * twice per day.
 */
export async function getCachedIGDBDiscoverSections(): Promise<DiscoverSections> {
  const slot = getDiscoverRefreshSlot()
  try {
    return await unstable_cache(
      () => fetchIGDBDiscoverSections(),
      ["igdb-discover-sections", slot],
      { revalidate: DISCOVER_CACHE_TTL_SECONDS, tags: [EXPLORE_GAMES_TAG] }
    )()
  } catch (error) {
    console.error("[getCachedIGDBDiscoverSections] Error:", error)
    return lastGoodDiscoverSections ?? { trendingGames: [], nearbyReleases: [] }
  }
}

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
