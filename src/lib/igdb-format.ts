import type { IGDBGame } from "@/lib/search-scoring"

// Re-fetch IGDB details at most every 30 days per game
export const GAME_METADATA_STALE_MS = 30 * 24 * 60 * 60 * 1000

export function isGameMetadataStale(detailsSyncedAt: Date | null | undefined): boolean {
  if (!detailsSyncedAt) return false
  return Date.now() - detailsSyncedAt.getTime() > GAME_METADATA_STALE_MS
}

export type IGDBTargetSize = "t_cover_big" | "t_cover_big_2x" | "t_screenshot_big" | "t_1080p"

export function formatIGDBImageUrl(
  url: string | undefined | null,
  size: IGDBTargetSize
): string | null {
  if (!url) return null
  return `https:${url.replace("t_thumb", size)}`
}

export function formatIGDBImageList(
  items: { url?: string }[] | undefined,
  size: "t_screenshot_big" | "t_1080p",
  limit: number
): string[] {
  return (items ?? [])
    .filter((item): item is { url: string } => Boolean(item?.url))
    .slice(0, limit)
    .map((item) => `https:${item.url.replace("t_thumb", size)}`)
}

export function extractUniqueNames(
  items: ({ name?: string } | null | undefined)[] | undefined
): string[] {
  return Array.from(
    new Set((items ?? []).map((item) => item?.name).filter((n): n is string => Boolean(n)))
  )
}

export function parseIGDBCoreFields(
  game: Pick<IGDBGame, "first_release_date" | "total_rating" | "rating" | "cover">
) {
  const releaseDate = game.first_release_date
    ? new Date(game.first_release_date * 1000)
    : null
  const rawRating = game.total_rating ?? game.rating
  const rating = rawRating ? Math.round(rawRating) : null
  const coverUrl = formatIGDBImageUrl(game.cover?.url, "t_cover_big_2x")

  return { releaseDate, rating, coverUrl }
}
