import { notFound } from "next/navigation"
import { after } from "next/server"
import { prisma } from "@/lib/prisma"
import { requireAuthenticatedUser } from "@/lib/auth-user"
import { getServerI18n } from "@/lib/i18n-server"
import { syncGameMetadataIfMissing } from "@/lib/api/games"
import { isGameMetadataStale } from "@/lib/igdb-format"
import { getUserCatalogOptions, getUserCompanions } from "@/lib/queries/user-catalog"
import {
  computeAverageRating,
  getEffectiveStatus,
  getShortPlatformName,
  sortPlaythroughsChronologically,
} from "@/lib/game-utils"
import { PageContainer } from "@/components/ui/PageShell"
import { GameDetailClient } from "@/components/game/GameDetailClient"
import type { GalleryImageItem } from "@/components/game/GameGallery"
import { getMediaKindFromPath } from "@/lib/importers/import-media"
import type { EconomyPlaythroughItem } from "@/components/game/EconomySection"
import type { FullPlaythroughData } from "@/components/game/PlaythroughModal"

export const dynamic = "force-dynamic"

interface GamePageProps {
  params: Promise<{ id: string }>
  searchParams: Promise<{ playthrough?: string }>
}

const INLINE_IMAGE_RE = /!\[[^\]]*\]\(([^)\s]+)\)/g

export default async function GamePage({ params, searchParams }: GamePageProps) {
  const [{ id }, query] = await Promise.all([params, searchParams])

  const [initialGame, user, { locale, t }] = await Promise.all([
    prisma.game.findUnique({ where: { id } }),
    requireAuthenticatedUser(),
    getServerI18n(),
  ])

  const needsInitialSync = !initialGame || !initialGame.detailsSyncedAt
  if (isGameMetadataStale(initialGame?.detailsSyncedAt)) {
    after(async () => {
      await syncGameMetadataIfMissing(id)
    })
  }

  const [synced, libraryEntry, catalog, companionSuggestions] = await Promise.all([
    needsInitialSync ? syncGameMetadataIfMissing(id) : Promise.resolve(null),
    prisma.libraryEntry.findUnique({
      where: { userId_gameId: { userId: user.id, gameId: id } },
      select: {
        id: true,
        rating: true,
        isFavorite: true,
        quickNotes: true,
        images: {
          orderBy: { createdAt: "asc" },
          select: { id: true, url: true, caption: true },
        },
        playthroughs: {
          orderBy: { createdAt: "asc" }, // Chronological: #1 oldest -> #N newest
          select: {
            id: true,
            status: true,
            platform: true,
            startDate: true,
            endDate: true,
            companions: {
              select: { companion: { select: { name: true } } },
              orderBy: { companion: { name: "asc" } },
            },
            rating: true,
            review: true,
            isPhysical: true,
            purchaseGifted: true,
            purchasePrice: true,
            purchaseSharePercent: true,
            purchaseStoreId: true,
            purchaseStore: { select: { name: true } },
            purchaseDate: true,
            saleGifted: true,
            salePrice: true,
            saleSharePercent: true,
            saleStoreId: true,
            saleStore: { select: { name: true } },
            saleDate: true,
            extraExpenses: true,
            includedInPlan: true,
            planId: true,
            plan: { select: { name: true } },
            otherAcquisition: true,
            createdAt: true,
            updatedAt: true,
            journalEntries: {
              orderBy: { createdAt: "desc" },
              select: {
                id: true,
                title: true,
                content: true,
                isReview: true,
                imageUrl: true,
                createdAt: true,
              },
            },
          },
        },
      },
    }),
    getUserCatalogOptions(user.id),
    getUserCompanions(user.id),
  ])

  const game = synced ?? initialGame
  if (!game) notFound()

  const releaseYear = game.firstReleaseDate ? game.firstReleaseDate.getFullYear() : null
  const formattedReleaseDate = game.firstReleaseDate
    ? game.firstReleaseDate.toLocaleDateString(locale, {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : null

  const rawPlaythroughs = libraryEntry?.playthroughs ?? []

  // Chronological order by date: #1 oldest -> #N newest
  const chronologicalPlaythroughs = sortPlaythroughsChronologically(rawPlaythroughs)
  const effectiveStatus = libraryEntry ? getEffectiveStatus(chronologicalPlaythroughs) : null

  const averageRating = libraryEntry
    ? computeAverageRating(chronologicalPlaythroughs, libraryEntry.rating)
    : null

  // Numbered #1 (oldest) -> #N (newest), then reversed for display on the game sheet (#N -> #1)
  const playthroughs: FullPlaythroughData[] = chronologicalPlaythroughs
    .map((pt, idx) => ({
      id: pt.id,
      number: idx + 1,
      status: pt.status,
      platform: pt.platform,
      startDate: pt.startDate,
      endDate: pt.endDate,
      companions: pt.companions.map(({ companion }) => companion.name),
      rating: pt.rating,
      review: pt.review,
      isPhysical: pt.isPhysical,
      purchaseGifted: pt.purchaseGifted,
      purchasePrice: pt.purchasePrice,
      purchaseSharePercent: pt.purchaseSharePercent,
      purchaseStoreId: pt.purchaseStoreId,
      purchaseDate: pt.purchaseDate,
      saleGifted: pt.saleGifted,
      salePrice: pt.salePrice,
      saleSharePercent: pt.saleSharePercent,
      saleStoreId: pt.saleStoreId,
      saleDate: pt.saleDate,
      extraExpenses: pt.extraExpenses,
      includedInPlan: pt.includedInPlan,
      planId: pt.planId,
      otherAcquisition: pt.otherAcquisition,
      journalEntries: pt.journalEntries.map((j) => ({
        id: j.id,
        title: j.title,
        content: j.content,
        isReview: j.isReview,
        imageUrl: j.imageUrl,
        createdAt: j.createdAt.toISOString(),
      })),
    }))
    .reverse()

  const economyItems: EconomyPlaythroughItem[] = chronologicalPlaythroughs
    .map((pt, idx) => ({
      id: pt.id,
      number: idx + 1,
      platform: pt.platform,
      includedInPlan: pt.includedInPlan,
      planName: pt.plan?.name ?? null,
      otherAcquisition: pt.otherAcquisition,
      purchaseGifted: pt.purchaseGifted,
      purchasePrice: pt.purchasePrice,
      purchaseSharePercent: pt.purchaseSharePercent,
      purchaseStoreName: pt.purchaseStore?.name ?? null,
      purchaseDate: pt.purchaseDate,
      saleGifted: pt.saleGifted,
      salePrice: pt.salePrice,
      saleSharePercent: pt.saleSharePercent,
      saleStoreName: pt.saleStore?.name ?? null,
      saleDate: pt.saleDate,
      extraExpenses: pt.extraExpenses,
    }))
    .reverse()

  const officialImages: GalleryImageItem[] = [
    ...game.artworks.map((url, idx) => ({
      id: `art-${idx}`,
      url,
      alt: game.title,
      isMine: false,
      sourceLabel: t("gallery_source_artwork"),
    })),
    ...game.screenshots.map((url, idx) => ({
      id: `ss-${idx}`,
      url,
      alt: game.title,
      isMine: false,
      sourceLabel: t("gallery_source_screenshot"),
    })),
  ]

  const userImages: GalleryImageItem[] = []
  const seenUrls = new Set<string>()
  const pushUserImg = (
    idKey: string,
    url: string,
    sourceLabel: string,
    mediaType: "image" | "video" = "image"
  ) => {
    if (seenUrls.has(url)) return
    seenUrls.add(url)
    userImages.push({ id: idKey, url, mediaType, alt: game.title, isMine: true, sourceLabel })
  }

  for (const pt of playthroughs) {
    for (const entry of pt.journalEntries) {
      if (entry.imageUrl) {
        pushUserImg(`pt-${entry.id}`, entry.imageUrl, `#${pt.number} · ${getShortPlatformName(pt.platform)}`)
      }
      for (const m of entry.content.matchAll(INLINE_IMAGE_RE)) {
        pushUserImg(`pt-md-${entry.id}-${m[1]}`, m[1], `#${pt.number} · ${getShortPlatformName(pt.platform)}`)
      }
    }
  }
  if (libraryEntry?.quickNotes) {
    for (const m of libraryEntry.quickNotes.matchAll(INLINE_IMAGE_RE)) {
      pushUserImg(`qn-${m[1]}`, m[1], t("game_quick_notes"))
    }
  }
  for (const image of libraryEntry?.images ?? []) {
    const mediaType = getMediaKindFromPath(image.url) === "video" ? "video" : "image"
    pushUserImg(`lib-${image.id}`, image.url, t("gallery_title"), mediaType)
  }

  const initialPlaythroughId =
    query.playthrough && playthroughs.some((p) => p.id === query.playthrough)
      ? query.playthrough
      : null

  return (
    <PageContainer>
      <GameDetailClient
        game={{
          id: game.id,
          title: game.title,
          coverUrl: game.coverUrl,
          releaseYear,
          formattedReleaseDate,
          igdbRating: game.igdbRating,
          summary: game.summary,
          developers: game.developers,
          publishers: game.publishers,
          genres: game.genres,
          gameModes: game.gameModes,
          platforms: game.platforms,
        }}
        inLibrary={Boolean(libraryEntry)}
        libraryEntryId={libraryEntry?.id ?? null}
        effectiveStatus={effectiveStatus}
        initialIsFavorite={libraryEntry?.isFavorite ?? false}
        initialQuickNotes={libraryEntry?.quickNotes ?? ""}
        averageRating={averageRating}
        playthroughs={playthroughs}
        economyItems={economyItems}
        officialImages={officialImages}
        userImages={userImages}
        customPlatforms={catalog.customPlatformNames}
        companionSuggestions={companionSuggestions}
        stores={catalog.stores}
        plans={catalog.plans}
        initialPlaythroughId={initialPlaythroughId}
      />
    </PageContainer>
  )
}
