import { prisma } from "@/lib/prisma"
import { requireAuthenticatedUser } from "@/lib/auth-user"
import { GAME_CARD_SELECT } from "@/lib/prisma-selects"
import { STATUS_ORDER, type LibraryStatusKey } from "@/lib/game-utils"
import {
  ALL,
  parseDefaultLibraryView,
  type DefaultLibraryView,
  type LibraryEntryWithDetails,
} from "@/lib/library-filter"
import { PageContainer } from "@/components/ui/PageShell"
import { LibraryFilter } from "./LibraryFilter"

export const dynamic = "force-dynamic"

const VALID_STATUS_TABS = new Set<string>([ALL, ...STATUS_ORDER])

export default async function LibraryPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; platform?: string; favorite?: string }>
}) {
  const [user, resolvedParams] = await Promise.all([
    requireAuthenticatedUser(),
    searchParams,
  ])

  const savedDefaultView = parseDefaultLibraryView(user.defaultLibraryView)

  const rawStatus = resolvedParams.status?.toUpperCase()
  const statusOverride =
    rawStatus && VALID_STATUS_TABS.has(rawStatus)
      ? (rawStatus as LibraryStatusKey | typeof ALL)
      : undefined

  const platformOverride = resolvedParams.platform?.trim() || undefined
  const favoritesOverride =
    resolvedParams.favorite !== undefined
      ? resolvedParams.favorite === "1" || resolvedParams.favorite === "true"
      : undefined

  const initialView: DefaultLibraryView = {
    ...savedDefaultView,
    ...(statusOverride !== undefined ? { status: statusOverride } : {}),
    ...(platformOverride !== undefined ? { platform: platformOverride } : {}),
    ...(favoritesOverride !== undefined ? { favoritesOnly: favoritesOverride } : {}),
  }

  const entries: LibraryEntryWithDetails[] = await prisma.libraryEntry.findMany({
    where: { userId: user.id },
    select: {
      id: true,
      rating: true,
      isFavorite: true,
      ownership: true,
      game: { select: GAME_CARD_SELECT },
      playthroughs: {
        select: {
          status: true,
          platform: true,
          startDate: true,
          endDate: true,
          rating: true,
          isPhysical: true,
          purchaseGifted: true,
          purchasePrice: true,
          purchaseSharePercent: true,
          purchaseDate: true,
          saleGifted: true,
          salePrice: true,
          saleSharePercent: true,
          saleDate: true,
          extraExpenses: true,
          purchaseStore: { select: { name: true } },
          saleStore: { select: { name: true } },
          includedInPlan: true,
          plan: { select: { name: true } },
          otherAcquisition: true,
          createdAt: true,
          updatedAt: true,
        },
        orderBy: { updatedAt: "desc" },
      },
    },
    orderBy: { updatedAt: "desc" },
  })

  return (
    <PageContainer>
      <LibraryFilter entries={entries} initialView={initialView} />
    </PageContainer>
  )
}
