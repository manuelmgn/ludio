"use server"

import { after } from "next/server"
import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { mapIGDBGameType, type GameType } from "@/lib/game-types"
import {
  evaluateGameRelevance,
  getQueryVariants,
  normalizeText,
  type IGDBGame,
} from "@/lib/search-scoring"

export interface UnifiedLibraryHit {
  id: string
  title: string
  coverUrl: string | null
  releaseYear: number | null
  rating: number | null
  status: "PLAYING" | "COMPLETED" | "ON_HOLD" | "ABANDONED" | "WISH"
  platform: string | null
}

export interface UnifiedSearchResult {
  success: true
  library: UnifiedLibraryHit[]
  catalog: SearchGameItem[]
}

export async function searchUnified(
  query: string
): Promise<UnifiedSearchResult | { success: false; error: string }> {
  const trimmed = query.trim()
  if (trimmed.length < 2) {
    return { success: true, library: [], catalog: [] }
  }

  try {
    const session = await auth()
    const userId = session?.user?.id
    if (!userId) {
      return { success: false, error: "Debes iniciar sesión." }
    }

    const [libraryEntries, catalogResult] = await Promise.all([
      prisma.libraryEntry.findMany({
        where: {
          userId,
          game: {
            title: {
              contains: trimmed,
              mode: "insensitive",
            },
          },
        },
        take: 6,
        orderBy: { updatedAt: "desc" },
        include: {
          game: {
            select: {
              id: true,
              title: true,
              coverUrl: true,
              firstReleaseDate: true,
            },
          },
          playthroughs: {
            take: 1,
            orderBy: { updatedAt: "desc" },
            select: {
              status: true,
              platform: true,
            },
          },
        },
      }),
      searchGames(trimmed),
    ])

    const libraryIds = new Set<string>()
    const library: UnifiedLibraryHit[] = libraryEntries.map((entry) => {
      libraryIds.add(entry.game.id)
      const latest = entry.playthroughs[0]
      return {
        id: entry.game.id,
        title: entry.game.title,
        coverUrl: entry.game.coverUrl,
        releaseYear: entry.game.firstReleaseDate
          ? entry.game.firstReleaseDate.getFullYear()
          : null,
        rating: entry.rating ?? null,
        status: latest ? latest.status : "WISH",
        platform: latest?.platform ?? null,
      }
    })

    const catalog = catalogResult.success
      ? catalogResult.data.filter((item) => !libraryIds.has(item.id)).slice(0, 6)
      : []

    return { success: true, library, catalog }
  } catch (error) {
    console.error("[searchUnified] Error:", error)
    return { success: false, error: "Erro ao buscar xogos." }
  }
}

export interface SearchGameItem {
  id: string
  title: string
  coverUrl: string | null
  firstReleaseDate: string | null
  releaseYear: number | null
  rating: number | null
  totalRatingCount: number | null
  relevanceScore: number
  gameType: GameType | null
}

interface SearchSuccess {
  success: true
  data: SearchGameItem[]
}

interface SearchError {
  success: false
  error: string
}

export type SearchResult = SearchSuccess | SearchError

let cachedToken: { token: string; expiresAt: number } | null = null
let inFlightToken: Promise<string> | null = null

const SEARCH_CACHE_TTL_MS = 5 * 60 * 1000
const SEARCH_CACHE_MAX_ENTRIES = 120
const IGDB_FETCH_TIMEOUT_MS = 8000

const searchCache = new Map<string, { data: SearchGameItem[]; expiresAt: number }>()
const inFlightSearches = new Map<string, Promise<SearchResult>>()

function getCachedSearch(key: string): SearchGameItem[] | null {
  const entry = searchCache.get(key)
  if (!entry) return null
  if (entry.expiresAt <= Date.now()) {
    searchCache.delete(key)
    return null
  }
  // Refresh LRU order
  searchCache.delete(key)
  searchCache.set(key, entry)
  return entry.data
}

function setCachedSearch(key: string, data: SearchGameItem[]) {
  if (searchCache.size >= SEARCH_CACHE_MAX_ENTRIES) {
    const oldestKey = searchCache.keys().next().value
    if (oldestKey !== undefined) {
      searchCache.delete(oldestKey)
    }
  }
  searchCache.set(key, { data, expiresAt: Date.now() + SEARCH_CACHE_TTL_MS })
}

async function getIGDBToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60000) {
    return cachedToken.token
  }

  if (inFlightToken) {
    return inFlightToken
  }

  const clientId = process.env.IGDB_CLIENT_ID
  const clientSecret = process.env.IGDB_CLIENT_SECRET

  if (!clientId || !clientSecret) {
    throw new Error("IGDB credentials not configured")
  }

  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    grant_type: "client_credentials",
  })

  inFlightToken = (async () => {
    const response = await fetch("https://id.twitch.tv/oauth2/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: body.toString(),
      signal: AbortSignal.timeout(IGDB_FETCH_TIMEOUT_MS),
    })

    if (!response.ok) {
      throw new Error(`Failed to fetch IGDB token: ${response.statusText}`)
    }

    const data = await response.json()
    if (typeof data?.access_token !== "string" || !data.access_token) {
      throw new Error("Invalid IGDB token response")
    }
    cachedToken = {
      token: data.access_token,
      expiresAt: Date.now() + (data.expires_in || 3600) * 1000,
    }

    return data.access_token as string
  })().finally(() => {
    inFlightToken = null
  })

  return inFlightToken
}

export async function searchGames(query: string): Promise<SearchResult> {
  const session = await auth()
  if (!session?.user) {
    return { success: false, error: "Debes iniciar sesión." }
  }

  const trimmed = query.trim()

  if (trimmed.length < 2) {
    return { success: false, error: "A busca debe ter polo menos 2 caracteres." }
  }

  const cacheKey = normalizeText(trimmed) || trimmed.toLowerCase()
  const cached = getCachedSearch(cacheKey)
  if (cached) {
    return { success: true, data: cached }
  }

  const existingInFlight = inFlightSearches.get(cacheKey)
  if (existingInFlight) {
    return existingInFlight
  }

  const searchTask = executeSearchGames(trimmed, cacheKey).finally(() => {
    inFlightSearches.delete(cacheKey)
  })
  inFlightSearches.set(cacheKey, searchTask)
  return searchTask
}

async function executeSearchGames(trimmed: string, cacheKey: string): Promise<SearchResult> {
  try {
    const token = await getIGDBToken()
    const variants = getQueryVariants(trimmed)

    // Parallel IGDB requests with balanced limits for low latency
    const cleanSearchQuery = trimmed.replace(/["\\]/g, "")
    const igdbFields =
      "fields name, alternative_names.name, cover.url, total_rating_count, total_rating, rating, hypes, game_type, version_parent, first_release_date;"

    let igdbHadError = false

    const searchPromise = fetch("https://api.igdb.com/v4/games", {
      method: "POST",
      headers: {
        "Client-ID": process.env.IGDB_CLIENT_ID as string,
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      body: `search "${cleanSearchQuery}"; ${igdbFields} limit 80;`,
      signal: AbortSignal.timeout(IGDB_FETCH_TIMEOUT_MS),
    })
      .then(async (r) => {
        if (r.status === 401) {
          cachedToken = null
          igdbHadError = true
          return []
        }
        if (!r.ok) {
          igdbHadError = true
          return []
        }
        return (await r.json()) as IGDBGame[]
      })
      .catch(() => {
        igdbHadError = true
        return [] as IGDBGame[]
      })

    const whereConditions = variants
      .map((v) => {
        const clean = v.replace(/["\\]/g, "")
        return `name ~ *"${clean}"* | alternative_names.name ~ *"${clean}"*`
      })
      .join(" | ")

    const popularityPromise = fetch("https://api.igdb.com/v4/games", {
      method: "POST",
      headers: {
        "Client-ID": process.env.IGDB_CLIENT_ID as string,
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      body: `${igdbFields} where (${whereConditions}); sort total_rating_count desc; limit 80;`,
      signal: AbortSignal.timeout(IGDB_FETCH_TIMEOUT_MS),
    })
      .then(async (r) => {
        if (r.status === 401) {
          cachedToken = null
          igdbHadError = true
          return []
        }
        if (!r.ok) {
          igdbHadError = true
          return []
        }
        return (await r.json()) as IGDBGame[]
      })
      .catch(() => {
        igdbHadError = true
        return [] as IGDBGame[]
      })

    const [searchRes, popularityRes] = await Promise.all([searchPromise, popularityPromise])

    const searchIds = new Set<number>()
    for (const g of searchRes) {
      if (g.id) searchIds.add(g.id)
    }

    // Merge without duplicates by ID
    const gameMap = new Map<number, IGDBGame>()
    for (const g of popularityRes) {
      if (g.id && g.name) gameMap.set(g.id, g)
    }
    for (const g of searchRes) {
      if (g.id && g.name && !gameMap.has(g.id)) {
        gameMap.set(g.id, g)
      }
    }

    const allGames = Array.from(gameMap.values())

    if (allGames.length === 0) {
      // Fallback: check local DB if IGDB returned 0 matches
      const localFallback = await prisma.game.findMany({
        where: {
          title: {
            contains: trimmed,
            mode: "insensitive",
          },
        },
        take: 50,
      })

      const formattedLocal: SearchGameItem[] = localFallback.map((g) => ({
        id: g.id,
        title: g.title,
        coverUrl: g.coverUrl,
        firstReleaseDate: g.firstReleaseDate ? g.firstReleaseDate.toISOString() : null,
        releaseYear: g.firstReleaseDate ? g.firstReleaseDate.getFullYear() : null,
        rating: g.igdbRating ?? null,
        totalRatingCount: null,
        relevanceScore: 100,
        gameType: null,
      }))

      if (formattedLocal.length > 0 && !igdbHadError) {
        setCachedSearch(cacheKey, formattedLocal)
      }
      return { success: true, data: formattedLocal }
    }

    // Evaluate relevance and filter out mid-word substring noise (e.g. "gta" inside "Eggtastic")
    const evaluatedGames = allGames.map((igdbGame) => ({
      igdbGame,
      evalResult: evaluateGameRelevance(igdbGame, trimmed, searchIds.has(igdbGame.id)),
    }))

    const keptGames = evaluatedGames.filter((entry) => entry.evalResult.keep)
    const finalPool = keptGames.length > 0 ? keptGames : evaluatedGames

    // Map each game to SearchGameItem with calculated relevance score and release date
    const formattedGames: SearchGameItem[] = finalPool.map(({ igdbGame, evalResult }) => {
      const releaseDate = igdbGame.first_release_date
        ? new Date(igdbGame.first_release_date * 1000)
        : null
      const rawRating = igdbGame.total_rating ?? igdbGame.rating

      return {
        id: igdbGame.id.toString(),
        title: igdbGame.name,
        coverUrl: igdbGame.cover?.url
          ? `https:${igdbGame.cover.url.replace("t_thumb", "t_cover_big")}`
          : null,
        firstReleaseDate: releaseDate ? releaseDate.toISOString() : null,
        releaseYear: releaseDate ? releaseDate.getFullYear() : null,
        rating: rawRating ? Math.round(rawRating) : null,
        totalRatingCount: igdbGame.total_rating_count || 0,
        relevanceScore: evalResult.score,
        gameType: mapIGDBGameType(igdbGame.game_type),
      }
    })

    // Sort by default by relevance score descending
    formattedGames.sort((a, b) => b.relevanceScore - a.relevanceScore)

    setCachedSearch(cacheKey, formattedGames)

    // Persist newly discovered games in a single bulk query AFTER the response is sent
    const topToPersist = formattedGames.slice(0, 50)
    after(async () => {
      try {
        await prisma.game.createMany({
          data: topToPersist.map((g) => ({
            id: g.id,
            title: g.title,
            coverUrl: g.coverUrl,
            firstReleaseDate: g.firstReleaseDate ? new Date(g.firstReleaseDate) : null,
            igdbRating: g.rating,
          })),
          skipDuplicates: true,
        })
      } catch (bgError) {
        console.error("[searchGames] Background persist error:", bgError)
      }
    })

    return { success: true, data: formattedGames }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro na busca."
    console.error("[searchGames] Error:", message)

    try {
      const localGames = await prisma.game.findMany({
        where: {
          title: {
            contains: trimmed,
            mode: "insensitive",
          },
        },
        take: 50,
      })

      const formattedLocal: SearchGameItem[] = localGames.map((g) => ({
        id: g.id,
        title: g.title,
        coverUrl: g.coverUrl,
        firstReleaseDate: g.firstReleaseDate ? g.firstReleaseDate.toISOString() : null,
        releaseYear: g.firstReleaseDate ? g.firstReleaseDate.getFullYear() : null,
        rating: g.igdbRating ?? null,
        totalRatingCount: null,
        relevanceScore: 100,
        gameType: null,
      }))

      return { success: true, data: formattedLocal }
    } catch {
      return { success: false, error: "Erro ao buscar xogos. Téntao de novo." }
    }
  }
}

interface IGDBGameDetails extends IGDBGame {
  summary?: string
  storyline?: string
  platforms?: { id: number; name: string }[]
  genres?: { id: number; name: string }[]
  game_modes?: { id: number; name: string }[]
  screenshots?: { id: number; url: string }[]
  artworks?: { id: number; url: string }[]
  involved_companies?: {
    developer?: boolean
    publisher?: boolean
    company?: { id: number; name: string }
  }[]
}

// Re-fetch IGDB details at most every 30 days per game
const DETAILS_SYNC_STALE_MS = 30 * 24 * 60 * 60 * 1000

export async function syncGameMetadataIfMissing(gameId: string) {
  try {
    const session = await auth()
    if (!session?.user) return null

    const numericId = Number(gameId)
    if (!Number.isInteger(numericId) || numericId <= 0) return null

    // Skip the external fetch when details were synced recently.
    const existing = await prisma.game.findUnique({
      where: { id: gameId },
      select: { detailsSyncedAt: true },
    })
    if (existing?.detailsSyncedAt) {
      const ageMs = Date.now() - existing.detailsSyncedAt.getTime()
      if (ageMs <= DETAILS_SYNC_STALE_MS) return null
    }

    const token = await getIGDBToken()
    const res = await fetch("https://api.igdb.com/v4/games", {
      method: "POST",
      headers: {
        "Client-ID": process.env.IGDB_CLIENT_ID as string,
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      body: `fields name, cover.url, summary, storyline, total_rating, total_rating_count, rating, first_release_date, platforms.name, genres.name, game_modes.name, screenshots.url, artworks.url, involved_companies.developer, involved_companies.publisher, involved_companies.company.name; where id = ${numericId}; limit 1;`,
      signal: AbortSignal.timeout(IGDB_FETCH_TIMEOUT_MS),
    })
    if (res.status === 401) {
      cachedToken = null
      return null
    }
    if (!res.ok) return null
    const items = (await res.json()) as IGDBGameDetails[]
    const igdbGame = items[0]
    if (!igdbGame) return null

    const releaseDate = igdbGame.first_release_date
      ? new Date(igdbGame.first_release_date * 1000)
      : null
    const rawRating = igdbGame.total_rating ?? igdbGame.rating
    const igdbRating = rawRating ? Math.round(rawRating) : null
    const igdbRatingCount = igdbGame.total_rating_count ?? null
    const coverUrl = igdbGame.cover?.url
      ? `https:${igdbGame.cover.url.replace("t_thumb", "t_cover_big")}`
      : undefined

    const screenshots = (igdbGame.screenshots ?? [])
      .filter((s) => Boolean(s?.url))
      .slice(0, 12)
      .map((s) => `https:${s.url.replace("t_thumb", "t_screenshot_big")}`)

    const artworks = (igdbGame.artworks ?? [])
      .filter((a) => Boolean(a?.url))
      .slice(0, 6)
      .map((a) => `https:${a.url.replace("t_thumb", "t_1080p")}`)

    const platforms = Array.from(
      new Set((igdbGame.platforms ?? []).map((p) => p?.name).filter((n): n is string => Boolean(n)))
    )
    const genres = Array.from(
      new Set((igdbGame.genres ?? []).map((g) => g?.name).filter((n): n is string => Boolean(n)))
    )
    const gameModes = Array.from(
      new Set((igdbGame.game_modes ?? []).map((m) => m?.name).filter((n): n is string => Boolean(n)))
    )

    const developers = Array.from(
      new Set(
        (igdbGame.involved_companies ?? [])
          .filter((ic) => ic?.developer && ic?.company?.name)
          .map((ic) => ic.company!.name)
      )
    )
    const publishers = Array.from(
      new Set(
        (igdbGame.involved_companies ?? [])
          .filter((ic) => ic?.publisher && ic?.company?.name)
          .map((ic) => ic.company!.name)
      )
    )

    return await prisma.game.upsert({
      where: { id: gameId },
      update: {
        title: igdbGame.name,
        firstReleaseDate: releaseDate,
        igdbRating,
        igdbRatingCount,
        summary: igdbGame.summary?.trim() || null,
        storyline: igdbGame.storyline?.trim() || null,
        screenshots,
        artworks,
        platforms,
        genres,
        gameModes,
        developers,
        publishers,
        detailsSyncedAt: new Date(),
        ...(coverUrl ? { coverUrl } : {}),
      },
      create: {
        id: gameId,
        title: igdbGame.name,
        coverUrl: coverUrl ?? null,
        firstReleaseDate: releaseDate,
        igdbRating,
        igdbRatingCount,
        summary: igdbGame.summary?.trim() || null,
        storyline: igdbGame.storyline?.trim() || null,
        screenshots,
        artworks,
        platforms,
        genres,
        gameModes,
        developers,
        publishers,
        detailsSyncedAt: new Date(),
      },
    })
  } catch (error) {
    console.error("[syncGameMetadataIfMissing] Error:", error)
    return null
  }
}
