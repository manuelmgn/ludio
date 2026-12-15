import { prisma } from "@/lib/prisma"
import { requireAuthenticatedUser } from "@/lib/auth-user"
import { getUserCatalogOptions, getUserCompanions } from "@/lib/queries/user-catalog"
import { getCachedExploreGames } from "@/lib/queries/explore-games"
import { PageContainer } from "@/components/ui/PageShell"
import { SearchClient } from "./SearchClient"

export const dynamic = "force-dynamic"

export default async function SearchPage() {
  const user = await requireAuthenticatedUser()

  const [libraryRows, exploreGames, catalogOptions, companionSuggestions] = await Promise.all([
    prisma.libraryEntry.findMany({
      where: { userId: user.id },
      select: { gameId: true },
    }),
    getCachedExploreGames(),
    getUserCatalogOptions(user.id),
    getUserCompanions(user.id),
  ])

  const libraryGameIds = libraryRows.map((r) => r.gameId)

  return (
    <PageContainer>
      <SearchClient
        initialLibraryIds={libraryGameIds}
        exploreGames={exploreGames}
        customPlatforms={catalogOptions.customPlatformNames}
        companionSuggestions={companionSuggestions}
        stores={catalogOptions.stores}
        plans={catalogOptions.plans}
      />
    </PageContainer>
  )
}
