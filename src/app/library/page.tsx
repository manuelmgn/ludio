import { prisma } from "@/lib/prisma"
import { requireAuthenticatedUser } from "@/lib/auth-user"
import { PageContainer } from "@/components/ui/PageShell"
import { LibraryFilter, type LibraryEntryWithDetails } from "./LibraryFilter"

export const dynamic = "force-dynamic"

const VALID_STATUS_TABS = new Set([
  "ALL",
  "PLAYING",
  "COMPLETED",
  "ON_HOLD",
  "ABANDONED",
  "WISH",
] as const)

type InitialStatusTab =
  | "ALL"
  | "PLAYING"
  | "COMPLETED"
  | "ON_HOLD"
  | "ABANDONED"
  | "WISH"

export default async function LibraryPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>
}) {
  const [user, resolvedParams] = await Promise.all([
    requireAuthenticatedUser(),
    searchParams,
  ])

  const rawStatus = resolvedParams.status?.toUpperCase()
  const initialStatus: InitialStatusTab =
    rawStatus && VALID_STATUS_TABS.has(rawStatus as InitialStatusTab)
      ? (rawStatus as InitialStatusTab)
      : "ALL"

  const entries: LibraryEntryWithDetails[] = await prisma.libraryEntry.findMany({
    where: { userId: user.id },
    include: {
      game: {
        select: {
          id: true,
          title: true,
          coverUrl: true,
          firstReleaseDate: true,
          igdbRating: true,
        },
      },
      playthroughs: {
        select: {
          status: true,
          platform: true,
          purchasePrice: true,
          salePrice: true,
          purchaseStore: {
            select: { name: true },
          },
          saleStore: {
            select: { name: true },
          },
          includedInPlan: true,
          plan: {
            select: { name: true },
          },
        },
        orderBy: { updatedAt: "desc" },
      },
    },
    orderBy: { updatedAt: "desc" },
  })

  return (
    <PageContainer>
      <LibraryFilter entries={entries} initialStatus={initialStatus} />
    </PageContainer>
  )
}
