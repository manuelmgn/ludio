import Link from "next/link"
import { ChevronRight, Compass, Gamepad2, Plus, ShoppingBag, Sparkles } from "lucide-react"
import { prisma } from "@/lib/prisma"
import { requireAuthenticatedUser } from "@/lib/auth-user"
import { getServerI18n } from "@/lib/i18n-server"
import { GAME_CARD_SELECT } from "@/lib/prisma-selects"
import {
  computeAverageRating,
  formatRelativeTime,
  getEffectiveStatus,
  getPrimaryPlaythrough,
  getShortPlatformName,
} from "@/lib/game-utils"
import { PageContainer, EmptyState } from "@/components/ui/PageShell"
import { SectionHeader } from "@/components/ui/SectionHeader"
import { InsetList } from "@/components/ui/InsetList"
import { GameCard } from "@/components/ui/GameCard"
import { GameCover } from "@/components/ui/GameCover"
import { StatusBadge } from "@/components/ui/StatusBadge"
import { buttonVariants } from "@/components/ui/Button"
import { BrandLogo } from "@/components/ui/BrandLogo"
import { Avatar } from "@/components/ui/Avatar"
import { ResumePlaythroughButton } from "@/components/game/ResumePlaythroughButton"
import { MarkdownRenderer } from "@/components/markdown/MarkdownRenderer"

export const dynamic = "force-dynamic"

export default async function HomePage() {
  const [user, { language, t }] = await Promise.all([
    requireAuthenticatedUser(),
    getServerI18n(),
  ])

  const [entries, latestJournal] = await Promise.all([
    prisma.libraryEntry.findMany({
      where: { userId: user.id },
      select: {
        id: true,
        rating: true,
        isFavorite: true,
        updatedAt: true,
        createdAt: true,
        game: { select: GAME_CARD_SELECT },
        playthroughs: {
          orderBy: { updatedAt: "desc" },
          select: {
            id: true,
            status: true,
            platform: true,
            rating: true,
            startDate: true,
            endDate: true,
            purchaseDate: true,
            purchasePrice: true,
            includedInPlan: true,
            plan: { select: { name: true } },
            createdAt: true,
            updatedAt: true,
          },
        },
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.playthroughJournalEntry.findFirst({
      where: { playthrough: { libraryEntry: { userId: user.id } } },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        content: true,
        isReview: true,
        createdAt: true,
        playthrough: {
          select: {
            platform: true,
            libraryEntry: {
              select: { game: { select: { id: true, title: true, coverUrl: true } } },
            },
          },
        },
      },
    }),
  ])

  const currentYear = new Date().getFullYear()
  const displayName = user.displayName || user.username

  // Playing now: strictly PLAYING first, then CASUAL, max 4 (3 on mobile via CSS)
  const playingPrimary = entries.filter((e) => getEffectiveStatus(e.playthroughs) === "PLAYING")
  const playingCasual = entries.filter((e) => getEffectiveStatus(e.playthroughs) === "CASUAL")
  const playingNow = [...playingPrimary, ...playingCasual].slice(0, 4)

  // Paused games (only shown if any exist)
  const pausedEntries = entries
    .filter((e) => getEffectiveStatus(e.playthroughs) === "ON_HOLD" && getPrimaryPlaythrough(e.playthroughs))
    .slice(0, 3)

  // Quiet 4-stat pulse (no money on Home)
  const completedEntries = entries.filter((e) => {
    const st = getEffectiveStatus(e.playthroughs)
    return st === "COMPLETED" || st === "INFINITE"
  })
  const completedThisYear = completedEntries.filter((e) => {
    const pt = getPrimaryPlaythrough(e.playthroughs)
    if (!pt) return false
    if (pt.endDate?.startsWith(String(currentYear))) return true
    return pt.updatedAt.getFullYear() === currentYear
  }).length

  const ratedGames = entries
    .map((e) => computeAverageRating(e.playthroughs, e.rating))
    .filter((r): r is number => r !== null)
  const averageRating =
    ratedGames.length > 0
      ? (ratedGames.reduce((acc, r) => acc + r, 0) / ratedGames.length).toFixed(1).replace(".", ",")
      : "—"

  // Recent activity: mix of recent purchases ("Comprado", zero prices) and status updates
  const recentActivity = entries
    .map((e) => {
      const latest = e.playthroughs[0]
      const primary = getPrimaryPlaythrough(e.playthroughs)
      const status = getEffectiveStatus(e.playthroughs)
      const isBought = Boolean(
        latest &&
          !latest.includedInPlan &&
          (latest.purchasePrice != null || latest.purchaseDate) &&
          status === "NOT_STARTED"
      )
      return {
        id: e.id,
        game: e.game,
        status,
        platform: primary?.platform ?? latest?.platform ?? null,
        isBought,
        date: latest?.updatedAt ?? e.updatedAt,
      }
    })
    .slice(0, 4)

  return (
    <PageContainer innerClassName="gap-7">
      {/* Header: mobile app logo right above greeting + desktop add button */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <div className="flex flex-col gap-2.5">
          <div className="md:hidden">
            <BrandLogo size="sm" />
          </div>
          <div className="flex items-center gap-3">
            <Avatar
              name={displayName}
              src={user.avatarUrl}
              size={40}
              className="hidden md:inline-flex"
            />
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              {t("home_greeting")}, {displayName}
            </h1>
          </div>
        </div>
        <Link
          href="/search"
          className={buttonVariants({ variant: "primary", size: "sm", className: "hidden sm:inline-flex" })}
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>{t("add_game")}</span>
        </Link>
      </header>

      {entries.length === 0 ? (
        <EmptyState
          icon={<Gamepad2 className="w-6 h-6" aria-hidden="true" />}
          title={t("home_empty_title")}
          description={t("home_empty_desc")}
          action={
            <Link href="/search" className={buttonVariants({ variant: "primary", size: "md" })}>
              <Compass className="w-4 h-4" aria-hidden="true" />
              <span>{t("library_explore_cta")}</span>
            </Link>
          }
        />
      ) : (
        <>
          {/* Playing Now */}
          {playingNow.length > 0 && (
            <section>
              <SectionHeader
                action={
                  <Link
                    href="/library?status=PLAYING"
                    className="inline-flex items-center gap-0.5 text-xs font-medium text-primary-text hover:text-white transition-colors"
                  >
                    <span>{t("home_view_all")}</span>
                    <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                }
              >
                {t("home_playing_now")}
              </SectionHeader>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-3 sm:gap-4">
                {playingNow.map((entry, idx) => {
                  const primary = getPrimaryPlaythrough(entry.playthroughs)
                  const avg = computeAverageRating(entry.playthroughs, entry.rating)
                  return (
                    <div key={entry.id} className={idx === 3 ? "hidden sm:block" : undefined}>
                      <GameCard
                        id={entry.game.id}
                        title={entry.game.title}
                        coverUrl={entry.game.coverUrl}
                        firstReleaseDate={entry.game.firstReleaseDate}
                        status={getEffectiveStatus(entry.playthroughs)}
                        isFavorite={entry.isFavorite}
                        platform={primary?.platform}
                        planName={primary?.includedInPlan ? primary.plan?.name ?? null : null}
                        personalRating={avg}
                      />
                    </div>
                  )
                })}
              </div>
            </section>
          )}

          {/* Quiet 4-Stat Pulse (No money) */}
          <section aria-label={t("stats_title")}>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
              {[
                { label: t("home_in_library"), value: entries.length, href: "/library" },
                { label: t("home_completed"), value: completedEntries.length, href: "/library?status=COMPLETED" },
                { label: `${t("home_this_year")} (${currentYear})`, value: completedThisYear, href: "/stats" },
                { label: t("home_avg_rating"), value: averageRating, href: "/stats" },
              ].map((stat) => (
                <Link
                  key={stat.label}
                  href={stat.href}
                  className="rounded-2xl bg-surface border border-separator px-4 py-3 hover:bg-surface-elevated hover:border-separator-strong transition-colors flex flex-col gap-1"
                >
                  <span className="text-[11px] font-medium text-muted truncate">{stat.label}</span>
                  <span className="font-mono text-xl font-medium text-foreground tabular-nums">
                    {stat.value}
                  </span>
                </Link>
              ))}
            </div>
          </section>

          {/* Paused Games (only when there are paused games) */}
          {pausedEntries.length > 0 && (
            <section>
              <SectionHeader
                action={
                  <Link
                    href="/library?status=ON_HOLD"
                    className="inline-flex items-center gap-0.5 text-xs font-medium text-primary-text hover:text-white transition-colors"
                  >
                    <span>{t("home_view_paused")}</span>
                    <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                }
              >
                {t("home_to_resume")}
              </SectionHeader>
              <InsetList>
                {pausedEntries.map((entry) => {
                  const pt = getPrimaryPlaythrough(entry.playthroughs)!
                  return (
                    <div key={entry.id} className="flex items-center gap-3 px-3.5 py-3">
                      <Link
                        href={`/games/${entry.game.id}`}
                        transitionTypes={["nav-forward"]}
                        className="flex items-center gap-3 flex-1 min-w-0 group"
                      >
                        <GameCover
                          src={entry.game.coverUrl}
                          title={entry.game.title}
                          sizes="48px"
                          igdbSize="cover_small"
                          fallbackIconClassName="w-4 h-4"
                          className="w-11 aspect-[3/4] rounded-lg shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-0.5">
                            <StatusBadge status="ON_HOLD" size="xs" />
                            {pt.platform && (
                              <span className="font-mono text-[11px] text-muted truncate">
                                {getShortPlatformName(pt.platform)}
                              </span>
                            )}
                          </div>
                          <p className="font-display font-semibold text-sm text-foreground group-hover:text-primary-text transition-colors truncate">
                            {entry.game.title}
                          </p>
                          <p className="text-xs text-label-tertiary mt-0.5">
                            {t("home_paused_since")} {formatRelativeTime(pt.updatedAt, language)}
                          </p>
                        </div>
                      </Link>
                      <ResumePlaythroughButton playthroughId={pt.id} gameTitle={entry.game.title} />
                    </div>
                  )
                })}
              </InsetList>
            </section>
          )}

          {/* Recent Activity & Latest Note */}
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            <section className={latestJournal ? "lg:col-span-3" : "lg:col-span-5"}>
              <SectionHeader
                action={
                  <Link
                    href="/library"
                    className="inline-flex items-center gap-0.5 text-xs font-medium text-primary-text hover:text-white transition-colors"
                  >
                    <span>{t("home_view_library")}</span>
                    <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                }
              >
                {t("home_recent_activity")}
              </SectionHeader>
              <InsetList>
                {recentActivity.map((item) => (
                  <Link
                    key={item.id}
                    href={`/games/${item.game.id}`}
                    transitionTypes={["nav-forward"]}
                    className="flex items-center gap-3 px-3.5 py-2.5 hover:bg-fill-tertiary transition-colors group"
                  >
                    <GameCover
                      src={item.game.coverUrl}
                      title={item.game.title}
                      sizes="40px"
                      igdbSize="cover_small"
                      fallbackIconClassName="w-4 h-4"
                      className="w-10 aspect-[3/4] rounded-lg shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap mb-0.5">
                        <StatusBadge status={item.status} size="xs" />
                        {item.isBought && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-fill-secondary px-1.5 py-0.5 text-[10px] font-status font-medium text-muted">
                            <ShoppingBag className="w-2.5 h-2.5" aria-hidden="true" />
                            {t("home_bought")}
                          </span>
                        )}
                      </div>
                      <p className="font-display font-semibold text-sm text-foreground group-hover:text-primary-text transition-colors truncate">
                        {item.game.title}
                      </p>
                      <p className="text-xs text-label-tertiary">
                        {item.platform ? `${getShortPlatformName(item.platform)} · ` : ""}
                        {formatRelativeTime(item.date, language)}
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-label-tertiary shrink-0" aria-hidden="true" />
                  </Link>
                ))}
              </InsetList>
            </section>

            {latestJournal && (
              <section className="lg:col-span-2 lg:relative lg:min-h-[280px]">
                <div className="flex flex-col lg:absolute lg:inset-0">
                  <SectionHeader>{t("home_latest_note")}</SectionHeader>
                  <Link
                    href={`/games/${latestJournal.playthrough.libraryEntry.game.id}`}
                    transitionTypes={["nav-forward"]}
                    className="group flex flex-col flex-1 min-h-0 rounded-2xl bg-surface border border-separator p-4 hover:bg-surface-elevated hover:border-separator-strong transition-colors"
                  >
                    <div className="flex items-center gap-2 mb-2 shrink-0">
                      <Sparkles className="w-3.5 h-3.5 text-primary-text shrink-0" aria-hidden="true" />
                      <span className="font-display font-semibold text-sm truncate">
                        {latestJournal.playthrough.libraryEntry.game.title}
                      </span>
                    </div>
                    {latestJournal.title && (
                      <p className="font-display font-bold text-sm text-foreground mb-1.5 shrink-0">
                        {latestJournal.title}
                      </p>
                    )}
                    <div className="relative flex-1 min-h-0 overflow-hidden max-h-48 lg:max-h-none">
                      {latestJournal.content.trim() ? (
                        <>
                          <MarkdownRenderer
                            source={latestJournal.content}
                            variant="preview"
                            className="pb-6"
                          />
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-x-0 bottom-0 h-7 bg-gradient-to-t from-surface group-hover:from-surface-elevated to-transparent transition-colors"
                          />
                        </>
                      ) : (
                        <p className="text-sm text-muted italic">...</p>
                      )}
                    </div>
                    <div className="mt-3 pt-2.5 border-t border-separator flex items-center justify-between text-xs text-label-tertiary shrink-0">
                      <span className="font-mono">
                        {getShortPlatformName(latestJournal.playthrough.platform)} ·{" "}
                        {formatRelativeTime(latestJournal.createdAt, language)}
                      </span>
                      <span className="text-primary-text font-medium inline-flex items-center gap-0.5">
                        {t("home_open_sheet")}
                        <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                    </div>
                  </Link>
                </div>
              </section>
            )}
          </div>
        </>
      )}
    </PageContainer>
  )
}
