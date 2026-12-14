import { signOut } from "@/auth"
import { prisma } from "@/lib/prisma"
import { requireAuthenticatedUser } from "@/lib/auth-user"
import { GAME_CARD_SELECT, LATEST_PLAYTHROUGH_SELECT } from "@/lib/prisma-selects"
import { DashboardClient } from "./DashboardClient"

export const dynamic = "force-dynamic"

export interface UserStats {
  totalGames: number
  playingCount: number
  completedCount: number
  onHoldCount: number
  abandonedCount: number
  wishlistCount: number
  averageRating: number | null
  ratedGamesCount: number
  totalSpent: number
  totalEarned: number
  netBalance: number
  pricingGamesCount: number
  recentEntries: {
    id: string
    rating?: number | null
    updatedAt: Date
    game: {
      id: string
      title: string
      coverUrl: string | null
      firstReleaseDate: Date | null
      igdbRating: number | null
    }
    latestStatus?: string | null
    platform?: string | null
  }[]
}

export default async function DashboardPage() {
  const user = await requireAuthenticatedUser()

  // Slim entries: only the latest playthrough per entry plus rating data.
  // Pricing totals are aggregated in the database instead of summing in JS.
  const [entries, pricingAggregate, pricingGamesCount] = await Promise.all([
    prisma.libraryEntry.findMany({
      where: { userId: user.id },
      select: {
        id: true,
        rating: true,
        updatedAt: true,
        game: { select: GAME_CARD_SELECT },
        playthroughs: LATEST_PLAYTHROUGH_SELECT,
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.playthrough.aggregate({
      where: { libraryEntry: { userId: user.id } },
      _sum: { purchasePrice: true, salePrice: true },
    }),
    prisma.libraryEntry.count({
      where: {
        userId: user.id,
        playthroughs: {
          some: {
            OR: [{ purchasePrice: { not: null } }, { salePrice: { not: null } }],
          },
        },
      },
    }),
  ])

  const totalGames = entries.length
  let playingCount = 0
  let completedCount = 0
  let onHoldCount = 0
  let abandonedCount = 0
  let wishlistCount = 0
  let ratingSum = 0
  let ratedGamesCount = 0

  for (const entry of entries) {
    if (entry.rating) {
      ratingSum += entry.rating
      ratedGamesCount++
    }

    const latest = entry.playthroughs[0]
    if (!latest) {
      wishlistCount++
    } else if (latest.status === "PLAYING") playingCount++
    else if (latest.status === "COMPLETED") completedCount++
    else if (latest.status === "ON_HOLD") onHoldCount++
    else if (latest.status === "ABANDONED") abandonedCount++
  }

  const averageRating = ratedGamesCount > 0 ? Number((ratingSum / ratedGamesCount).toFixed(1)) : null
  const totalSpent = pricingAggregate._sum.purchasePrice ?? 0
  const totalEarned = pricingAggregate._sum.salePrice ?? 0
  const netBalance = Number((totalEarned - totalSpent).toFixed(2))

  const recentEntries = entries.slice(0, 5).map((e) => ({
    id: e.id,
    rating: e.rating,
    updatedAt: e.updatedAt,
    game: e.game,
    latestStatus: e.playthroughs[0]?.status || (e.playthroughs.length === 0 ? "WISH" : null),
    platform: e.playthroughs[0]?.platform || null,
  }))

  const stats: UserStats = {
    totalGames,
    playingCount,
    completedCount,
    onHoldCount,
    abandonedCount,
    wishlistCount,
    averageRating,
    ratedGamesCount,
    totalSpent: Number(totalSpent.toFixed(2)),
    totalEarned: Number(totalEarned.toFixed(2)),
    netBalance,
    pricingGamesCount,
    recentEntries,
  }

  const handleSignOut = async () => {
    "use server"
    await signOut({ redirectTo: "/login" })
  }

  return (
    <DashboardClient
      user={{ name: user.username, email: user.email }}
      stats={stats}
      signOutAction={handleSignOut}
    />
  )
}
