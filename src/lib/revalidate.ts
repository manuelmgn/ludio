import { revalidatePath } from "next/cache"

/**
 * Revalidates all pages affected when a game's library entry or playthrough changes.
 */
export function revalidateLibraryGame(
  gameId: string,
  options?: { playthroughId?: string; includeHome?: boolean }
) {
  revalidatePath(`/games/${gameId}`)
  if (options?.playthroughId) {
    revalidatePath(`/games/${gameId}/playthroughs/${options.playthroughId}`)
  }
  revalidatePath("/library")
  revalidatePath("/dashboard")
  revalidatePath("/stats")
  if (options?.includeHome !== false) {
    revalidatePath("/")
  }
}

/**
 * Revalidates a playthrough route along with the parent game sheet.
 */
export function revalidateGameSubpage(gameId: string, subpage: { playthroughId: string }) {
  revalidatePath(`/games/${gameId}/playthroughs/${subpage.playthroughId}`)
  revalidatePath(`/games/${gameId}`)
}

/**
 * Revalidates settings and library views when user platforms, stores, or plans change.
 */
export function revalidateSettingsPaths() {
  revalidatePath("/settings")
  revalidatePath("/library")
}
