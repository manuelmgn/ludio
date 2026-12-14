import { notFound } from "next/navigation"
import { BookOpen, Palette } from "lucide-react"
import { prisma } from "@/lib/prisma"
import { requireAuthenticatedUser } from "@/lib/auth-user"
import { getServerI18n } from "@/lib/i18n-server"
import { GAME_SUBPAGE_SELECT } from "@/lib/prisma-selects"
import { PageContainer } from "@/components/ui/PageShell"
import { GameSubpageHeader, NotInLibraryState } from "@/components/game/GameSubpageHeader"
import { CanvasEditor } from "./CanvasEditor"

export const dynamic = "force-dynamic"

interface CanvasPageProps {
  params: Promise<{
    id: string
  }>
}

export default async function CanvasPage({ params }: CanvasPageProps) {
  const { id: gameId } = await params

  const [user, { t }] = await Promise.all([
    requireAuthenticatedUser(),
    getServerI18n(),
  ])

  const [game, libraryEntry] = await Promise.all([
    prisma.game.findUnique({
      where: { id: gameId },
      select: GAME_SUBPAGE_SELECT,
    }),
    prisma.libraryEntry.findUnique({
      where: {
        userId_gameId: {
          userId: user.id,
          gameId: gameId,
        },
      },
      include: {
        gameCanvas: {
          include: {
            images: {
              orderBy: { createdAt: "desc" },
            },
          },
        },
      },
    }),
  ])

  if (!game) return notFound()

  if (!libraryEntry) {
    return (
      <NotInLibraryState
        gameId={gameId}
        icon={<Palette className="w-6 h-6" aria-hidden="true" />}
        title="Non tes este xogo na túa biblioteca."
        description="Debes engadir o xogo primeiro para poder acceder ao seu caderno Canvas de notas e capturas."
        ctaLabel={t("game_sheet")}
      />
    )
  }

  const canvas = libraryEntry.gameCanvas
  const initialContent = canvas?.content || ""
  const images = canvas?.images || []

  return (
    <PageContainer>
      <GameSubpageHeader
        gameId={gameId}
        gameTitle={game.title}
        releaseYear={game.firstReleaseDate ? game.firstReleaseDate.getFullYear() : null}
        igdbRating={game.igdbRating}
        backLabel={t("back_to_game")}
        switchHref={`/games/${gameId}/journal`}
        switchLabel={t("open_journal")}
        switchIcon={<BookOpen className="w-3.5 h-3.5 text-primary-hover" aria-hidden="true" />}
        icon={<Palette className="w-5 h-5" aria-hidden="true" />}
        heading={`${t("canvas")}: ${game.title}`}
        description={t("feature_canvas_desc")}
      />

      <CanvasEditor
        libraryEntryId={libraryEntry.id}
        initialContent={initialContent}
        images={images}
      />
    </PageContainer>
  )
}
