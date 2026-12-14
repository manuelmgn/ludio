/** Minimal Game columns needed by GameCard, Library, Dashboard, and Home. */
export const GAME_CARD_SELECT = {
  id: true,
  title: true,
  coverUrl: true,
  firstReleaseDate: true,
  igdbRating: true,
} as const

/** Minimal Game columns needed by subpages (Canvas / Journal). */
export const GAME_SUBPAGE_SELECT = {
  id: true,
  title: true,
  firstReleaseDate: true,
  igdbRating: true,
} as const

/** Minimal Playthrough query for deriving a library entry's latest status & platform. */
export const LATEST_PLAYTHROUGH_SELECT = {
  take: 1,
  orderBy: { updatedAt: "desc" as const },
  select: {
    status: true,
    platform: true,
  },
} as const
