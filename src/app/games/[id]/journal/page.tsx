import { notFound } from "next/navigation"
import Image from "next/image"
import {
  Palette,
  BookOpen,
  ScrollText,
  Camera,
  Gamepad2,
} from "lucide-react"
import { prisma } from "@/lib/prisma"
import { requireAuthenticatedUser } from "@/lib/auth-user"
import { getServerI18n } from "@/lib/i18n-server"
import { GAME_SUBPAGE_SELECT } from "@/lib/prisma-selects"
import { PRIVACY_I18N_KEY } from "@/lib/game-utils"
import { GlassPanel } from "@/components/ui/GlassPanel"
import { PageContainer } from "@/components/ui/PageShell"
import { GameSubpageHeader, NotInLibraryState } from "@/components/game/GameSubpageHeader"
import { JournalEditor } from "@/components/journal/JournalEditor"

export const dynamic = "force-dynamic"

interface JournalPageProps {
  params: Promise<{
    id: string
  }>
}

export default async function JournalPage({ params }: JournalPageProps) {
  const { id } = await params

  const [user, { t }] = await Promise.all([
    requireAuthenticatedUser(),
    getServerI18n(),
  ])

  const [game, libraryEntry] = await Promise.all([
    prisma.game.findUnique({
      where: { id },
      select: GAME_SUBPAGE_SELECT,
    }),
    prisma.libraryEntry.findUnique({
      where: {
        userId_gameId: {
          userId: user.id,
          gameId: id,
        },
      },
      include: {
        journalEntry: {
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
        gameId={id}
        icon={<Gamepad2 className="w-6 h-6" aria-hidden="true" />}
        title="Non tes este xogo na túa biblioteca."
        description="Engádeo primeiro á túa colección para poder escribir crónicas de partida."
        ctaLabel={t("game_sheet")}
      />
    )
  }

  const journal = libraryEntry.journalEntry

  return (
    <PageContainer>
      <GameSubpageHeader
        gameId={id}
        gameTitle={game.title}
        releaseYear={game.firstReleaseDate ? game.firstReleaseDate.getFullYear() : null}
        igdbRating={game.igdbRating}
        backLabel={t("back_to_game")}
        switchHref={`/games/${id}/canvas`}
        switchLabel={t("open_canvas")}
        switchIcon={<Palette className="w-3.5 h-3.5 text-primary-hover" aria-hidden="true" />}
        icon={<BookOpen className="w-5 h-5" aria-hidden="true" />}
        heading={`${t("journal")}: ${game.title}`}
      />

      <JournalEditor libraryEntryId={libraryEntry.id} />

      {journal && (journal.content || journal.images.length > 0) ? (
        <GlassPanel className="w-full flex flex-col gap-6">
          <h3 className="text-lg font-display font-semibold text-white border-b border-white/[0.08] pb-4 flex items-center gap-2">
            <ScrollText className="w-5 h-5 text-primary-hover" aria-hidden="true" />
            <span>As túas Entradas</span>
          </h3>

          {journal.content && (
            <div className="whitespace-pre-wrap font-sans text-zinc-200 leading-relaxed text-sm bg-[#0b0b12]/70 p-5 rounded-xl border border-white/[0.07]">
              {journal.content}
            </div>
          )}

          {journal.images.length > 0 && (
            <div className="mt-2">
              <h4 className="text-base font-display font-semibold text-white mb-4 flex items-center gap-2">
                <Camera className="w-4 h-4 text-primary-hover" aria-hidden="true" />
                <span>Capturas gardadas ({journal.images.length})</span>
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {journal.images.map((image) => (
                  <div
                    key={image.id}
                    className="relative aspect-video rounded-xl overflow-hidden border border-white/10 group bg-[#0c0c14]"
                  >
                    <Image
                      src={image.localUrl}
                      alt={t("canvas_image_alt")}
                      fill
                      sizes="(max-width: 640px) 92vw, (max-width: 768px) 46vw, 31vw"
                      className="object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute top-2 right-2 bg-black/75 backdrop-blur-md px-2 py-0.5 rounded-md text-[10px] text-zinc-200 font-mono border border-white/15">
                      {t(PRIVACY_I18N_KEY[image.privacyLevel])}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </GlassPanel>
      ) : (
        <GlassPanel className="text-center text-zinc-400 py-12 font-sans text-sm">
          {t("journal_empty")}
        </GlassPanel>
      )}
    </PageContainer>
  )
}
