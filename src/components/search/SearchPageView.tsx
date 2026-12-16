import { prisma } from "@/lib/prisma"
import { requireAuthenticatedUser } from "@/lib/auth-user"
import { getUserCatalogOptions, getUserCompanions } from "@/lib/queries/user-catalog"
import {
  getCachedIGDBDiscoverSections,
  getRelatedSearchGames,
} from "@/lib/queries/explore-games"
import { PageContainer } from "@/components/ui/PageShell"
import { SearchClient, type SearchMode } from "@/components/search/SearchClient"

interface SearchPageViewProps {
  mode?: SearchMode
}

export async function SearchPageView({ mode = "search" }: SearchPageViewProps) {
  const user = await requireAuthenticatedUser()

  const [libraryRows, discover, catalogOptions, companionSuggestions] = await Promise.all([
    prisma.libraryEntry.findMany({
      where: { userId: user.id },
      select: { gameId: true },
    }),
    getCachedIGDBDiscoverSections(),
    getUserCatalogOptions(user.id),
    getUserCompanions(user.id),
  ])

  const shownDiscoverIds = [
    ...discover.trendingGames.map((g) => g.id),
    ...discover.nearbyReleases.map((g) => g.id),
  ]

  const relatedGames = await getRelatedSearchGames(user.id, shownDiscoverIds)
  const libraryGameIds = libraryRows.map((r) => r.gameId)

  return (
    <PageContainer>
      <SearchClient
        mode={mode}
        initialLibraryIds={libraryGameIds}
        trendingGames={discover.trendingGames}
        nearbyReleases={discover.nearbyReleases}
        relatedGames={relatedGames}
        customPlatforms={catalogOptions.customPlatformNames}
        companionSuggestions={companionSuggestions}
        stores={catalogOptions.stores}
        plans={catalogOptions.plans}
      />
    </PageContainer>
  )
}
