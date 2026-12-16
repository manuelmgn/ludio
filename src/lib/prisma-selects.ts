/** Minimal Game columns needed by GameCard, Library, Dashboard, and Home. */
export const GAME_CARD_SELECT = {
  id: true,
  title: true,
  coverUrl: true,
  firstReleaseDate: true,
  igdbRating: true,
} as const

/** Minimal Playthrough query for deriving a library entry's effective status & primary platform. */
export const LATEST_PLAYTHROUGH_SELECT = {
  orderBy: { updatedAt: "desc" as const },
  select: {
    status: true,
    platform: true,
    startDate: true,
    endDate: true,
    createdAt: true,
    updatedAt: true,
  },
} as const
