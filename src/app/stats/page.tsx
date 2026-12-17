import { prisma } from "@/lib/prisma"
import { requireAuthenticatedUser } from "@/lib/auth-user"
import { PageContainer } from "@/components/ui/PageShell"
import { StatsClient, type StatsEntry } from "./StatsClient"

export const dynamic = "force-dynamic"

export default async function StatsPage() {
  const user = await requireAuthenticatedUser()

  const rows = await prisma.libraryEntry.findMany({
    where: { userId: user.id },
    select: {
      id: true,
      rating: true,
      createdAt: true,
      game: {
        select: {
          id: true,
          title: true,
        },
      },
      playthroughs: {
        orderBy: { updatedAt: "desc" },
        select: {
          id: true,
          status: true,
          platform: true,
          startDate: true,
          endDate: true,
          rating: true,
          purchasePrice: true,
          purchaseSharePercent: true,
          purchaseDate: true,
          purchaseStore: { select: { name: true } },
          salePrice: true,
          saleSharePercent: true,
          saleDate: true,
          extraExpenses: true,
          includedInPlan: true,
          updatedAt: true,
        },
      },
    },
  })

  const entries: StatsEntry[] = rows.map((r) => ({
    id: r.id,
    legacyRating: r.rating,
    createdAt: r.createdAt.toISOString(),
    game: r.game,
    playthroughs: r.playthroughs.map((p) => ({
      id: p.id,
      status: p.status,
      platform: p.platform,
      startDate: p.startDate,
      endDate: p.endDate,
      rating: p.rating,
      purchasePrice: p.purchasePrice,
      purchaseSharePercent: p.purchaseSharePercent,
      purchaseDate: p.purchaseDate,
      purchaseStoreName: p.purchaseStore?.name ?? null,
      salePrice: p.salePrice,
      saleSharePercent: p.saleSharePercent,
      saleDate: p.saleDate,
      extraExpenses: p.extraExpenses,
      includedInPlan: p.includedInPlan,
      updatedAt: p.updatedAt.toISOString(),
    })),
  }))

  return (
    <PageContainer>
      <StatsClient entries={entries} />
    </PageContainer>
  )
}
