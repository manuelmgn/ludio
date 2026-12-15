import { revalidatePath, updateTag } from "next/cache"

export const userLibraryTag = (userId: string) => `user:${userId}:library`
export const userCatalogTag = (userId: string) => `user:${userId}:catalog`
export const EXPLORE_GAMES_TAG = "catalog:explore"

function safeUpdateTag(tag: string) {
  if (typeof updateTag === "function") {
    updateTag(tag)
  }
}

/**
 * Revalidates all pages & per-user cached queries affected when a game's library
 * entry or playthrough changes.
 */
export function revalidateLibraryGame(
  gameId: string,
  options?: { userId?: string; playthroughId?: string; includeHome?: boolean }
) {
  if (options?.userId) {
    safeUpdateTag(userLibraryTag(options.userId))
  }
  revalidatePath(`/games/${gameId}`)
  if (options?.playthroughId) {
    revalidatePath(`/games/${gameId}/playthroughs/${options.playthroughId}`)
  }
  revalidatePath("/library")
  revalidatePath("/stats")
  if (options?.includeHome !== false) {
    revalidatePath("/")
  }
}

/**
 * Revalidates a playthrough route along with the parent game sheet.
 */
export function revalidateGameSubpage(
  gameId: string,
  subpage: { playthroughId: string; userId?: string }
) {
  if (subpage.userId) {
    safeUpdateTag(userLibraryTag(subpage.userId))
  }
  revalidatePath(`/games/${gameId}/playthroughs/${subpage.playthroughId}`)
  revalidatePath(`/games/${gameId}`)
}

/**
 * Revalidates settings and library views when user platforms, stores, or plans change.
 */
export function revalidateSettingsPaths(userId?: string, options?: { includeLibrary?: boolean }) {
  if (userId) {
    safeUpdateTag(userCatalogTag(userId))
    if (options?.includeLibrary) {
      safeUpdateTag(userLibraryTag(userId))
    }
  }
  revalidatePath("/settings")
  revalidatePath("/library")
}
