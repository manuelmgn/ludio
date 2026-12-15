import { prisma } from "@/lib/prisma"
import { requireAuthenticatedUser } from "@/lib/auth-user"
import { GAME_CARD_SELECT } from "@/lib/prisma-selects"
import { getUserCatalogOptions } from "@/lib/queries/user-catalog"
import { PageContainer } from "@/components/ui/PageShell"
import { SearchClient } from "./SearchClient"

export const dynamic = "force-dynamic"

export default async function SearchPage() {
  const user = await requireAuthenticatedUser()

  const [libraryRows, exploreGames, catalogOptions] = await Promise.all([
    prisma.libraryEntry.findMany({
      where: { userId: user.id },
      select: { gameId: true },
    }),
    prisma.game.findMany({
      where: { igdbRating: { not: null } },
      orderBy: [{ igdbRating: "desc" }, { createdAt: "desc" }],
      take: 12,
      select: GAME_CARD_SELECT,
    }),
    getUserCatalogOptions(user.id),
  ])

  const libraryGameIds = libraryRows.map((r) => r.gameId)

  return (
    <PageContainer>
      <SearchClient
        initialLibraryIds={libraryGameIds}
        exploreGames={exploreGames}
        customPlatforms={catalogOptions.customPlatformNames}
        stores={catalogOptions.stores}
        plans={catalogOptions.plans}
      />
    </PageContainer>
  )
}
