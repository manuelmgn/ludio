"use server"

import { revalidatePath } from "next/cache"
import type { OwnershipStatus, PlaythroughStatus } from "@generated/prisma/enums"
import { prisma } from "@/lib/prisma"
import { rateLimitError, requireActionUser } from "@/lib/action-helpers"
import { rateLimit } from "@/lib/rate-limit"
import { revalidateSettingsPaths } from "@/lib/revalidate"
import { deleteLocalUpload } from "@/lib/storage"
import { searchGames, type SearchGameItem } from "@/lib/api/games"
import { STANDARD_PLATFORMS } from "@/lib/game-utils"
import { companionConnections, resolveCompanionIds } from "@/lib/playthrough-companions"
import { normalizeText } from "@/lib/search-scoring"
import {
  isOwnershipStatus,
  isPlaythroughStatus,
  MAX_ENTITY_NAME_LENGTH,
  normalizePartialDateString,
  normalizePrice,
  normalizeRating,
  normalizeTextInput,
} from "@/lib/validation"
import type { ParsedPlaythrough } from "@/lib/importers/markdown-importer"

export interface ImportIGDBCandidate {
  id: string
  title: string
  coverUrl: string | null
  releaseYear: number | null
  firstReleaseDate: string | null
  alreadyInLibrary?: boolean
}

export type IGDBMatchConfidence = "matched" | "uncertain" | "not_found"

export interface IGDBBatchMatchItem {
  key: string
  confidence: IGDBMatchConfidence
  selected: ImportIGDBCandidate | null
  candidates: ImportIGDBCandidate[]
  alreadyInLibrary: boolean
}

export interface StagingImportGame {
  filename: string
  title: string
  igdbGame: ImportIGDBCandidate | null
  ownership: OwnershipStatus | null
  isFavorite: boolean
  quickNotes: string
  playthroughs: ParsedPlaythrough[]
  uploadedCoverUrl?: string | null
  uploadedGalleryUrls?: string[]
  journalReviewEntry?: { content: string; isReview: boolean } | null
}

const STANDARD_PLATFORM_SET = new Set(STANDARD_PLATFORMS.map((p) => p.toLowerCase()))
const LOCAL_UPLOAD_URL_RE = /^\/uploads\/[A-Za-z0-9][A-Za-z0-9._-]*$/
const LOCAL_UPLOAD_MD_RE = /!\[[^\]]*\]\((\/uploads\/[A-Za-z0-9][A-Za-z0-9._-]*)\)/g

function sanitizeLocalUploadUrl(url: unknown): string | null {
  if (typeof url !== "string") return null
  const trimmed = url.trim()
  if (!trimmed || trimmed.length > 200 || trimmed.includes("..")) return null
  return LOCAL_UPLOAD_URL_RE.test(trimmed) ? trimmed : null
}

function sanitizeLocalUploadUrls(urls: unknown): string[] {
  if (!Array.isArray(urls)) return []
  const clean: string[] = []
  const seen = new Set<string>()
  for (const raw of urls.slice(0, 1000)) {
    const url = sanitizeLocalUploadUrl(raw)
    if (url && !seen.has(url)) {
      seen.add(url)
      clean.push(url)
    }
  }
  return clean
}

function countLocalUploadsInMarkdown(text: string): number {
  return Array.from(text.matchAll(LOCAL_UPLOAD_MD_RE)).length
}

function slugId(prefix: string, title: string): string {
  const slug = title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
  return `${prefix}-${slug || "game"}`
}

function sanitizeHttpsUrl(url?: string | null): string | null {
  if (typeof url !== "string") return null
  const trimmed = url.trim()
  if (!trimmed || trimmed.length > 1000) return null
  return trimmed.startsWith("https://") ? trimmed : null
}

function toCandidate(item: SearchGameItem): ImportIGDBCandidate {
  return {
    id: item.id,
    title: item.title,
    coverUrl: item.coverUrl,
    releaseYear: item.releaseYear,
    firstReleaseDate: item.firstReleaseDate,
  }
}

function classifyMatch(
  searchQuery: string,
  results: SearchGameItem[]
): { confidence: IGDBMatchConfidence; selected: ImportIGDBCandidate | null; candidates: ImportIGDBCandidate[] } {
  const candidates = results.slice(0, 6).map(toCandidate)
  if (candidates.length === 0) {
    return { confidence: "not_found", selected: null, candidates: [] }
  }

  const normQuery = normalizeText(searchQuery)
  const exactMatches = candidates.filter((c) => normalizeText(c.title) === normQuery)

  if (exactMatches.length === 1) {
    return { confidence: "matched", selected: exactMatches[0], candidates }
  }
  if (exactMatches.length > 1) {
    // Multiple exact title matches (e.g. remakes) -> pick top-scored but mark uncertain
    return { confidence: "uncertain", selected: exactMatches[0], candidates }
  }

  // Also check alphanumeric-only match (handles punctuation differences like "Assassin's" vs "Assassins" or ":")
  const alnum = (s: string) => normalizeText(s).replace(/[^a-z0-9]/g, "")
  const alnumQuery = alnum(searchQuery)
  const alnumMatches = candidates.filter((c) => alnum(c.title) === alnumQuery)
  if (alnumMatches.length === 1) {
    return { confidence: "matched", selected: alnumMatches[0], candidates }
  }

  // Otherwise keep top candidate as suggestion, but mark uncertain so user confirms
  return { confidence: "uncertain", selected: null, candidates }
}

/**
 * Matches a batch of up to 10 parsed markdown games against IGDB.
 * Uses small concurrency to respect IGDB API rate limits.
 */
export async function matchMarkdownGamesWithIGDB(
  queries: { key: string; searchQuery: string }[]
): Promise<{ success: true; results: IGDBBatchMatchItem[] } | { success: false; error: string }> {
  try {
    const authResult = await requireActionUser()
    if (!authResult.ok) return { success: false, error: authResult.error }
    const userId = authResult.user.id

    const limitResult = await rateLimit(`import-igdb:${userId}`, 30, 60_000)
    if (!limitResult.allowed) {
      return { success: false, error: rateLimitError(limitResult.retryAfterSeconds).error }
    }

    if (!Array.isArray(queries) || queries.length === 0 || queries.length > 12) {
      return { success: false, error: "Lote de busca non válido." }
    }

    // Fetch existing user library game IDs once for this batch
    const userEntries = await prisma.libraryEntry.findMany({
      where: { userId },
      select: { gameId: true },
    })
    const ownedIds = new Set(userEntries.map((e) => e.gameId))

    const results: IGDBBatchMatchItem[] = []
    const CONCURRENCY = 2

    for (let i = 0; i < queries.length; i += CONCURRENCY) {
      const slice = queries.slice(i, i + CONCURRENCY)
      const batch = await Promise.all(
        slice.map(async ({ key, searchQuery }): Promise<IGDBBatchMatchItem> => {
          const clean = searchQuery.trim()
          if (clean.length < 2) {
            return { key, confidence: "not_found", selected: null, candidates: [], alreadyInLibrary: false }
          }
          const res = await searchGames(clean)
          if (!res.success) {
            return { key, confidence: "not_found", selected: null, candidates: [], alreadyInLibrary: false }
          }
          const classified = classifyMatch(clean, res.data)
          const alreadyInLibrary = classified.selected ? ownedIds.has(classified.selected.id) : false
          return {
            key,
            ...classified,
            alreadyInLibrary,
          }
        })
      )
      results.push(...batch)
    }

    return { success: true, results }
  } catch (error) {
    console.error("[matchMarkdownGamesWithIGDB] Error:", error)
    return { success: false, error: "Erro ao buscar coincidencias en IGDB." }
  }
}

/** Manual IGDB search for resolving uncertain/unmatched games in the Limbo UI. */
export async function searchIGDBForImport(
  query: string
): Promise<{ success: true; candidates: ImportIGDBCandidate[] } | { success: false; error: string }> {
  try {
    const authResult = await requireActionUser()
    if (!authResult.ok) return { success: false, error: authResult.error }

    const limitResult = await rateLimit(`import-igdb-search:${authResult.user.id}`, 40, 60_000)
    if (!limitResult.allowed) {
      return { success: false, error: rateLimitError(limitResult.retryAfterSeconds).error }
    }

    const trimmed = query.trim()
    if (trimmed.length < 2) return { success: true, candidates: [] }

    const [res, userEntries] = await Promise.all([
      searchGames(trimmed),
      prisma.libraryEntry.findMany({
        where: { userId: authResult.user.id },
        select: { gameId: true },
      }),
    ])
    if (!res.success) return { success: false, error: res.error }

    const ownedIds = new Set(userEntries.map((e) => e.gameId))
    return {
      success: true,
      candidates: res.data.slice(0, 6).map((item) => ({
        ...toCandidate(item),
        alreadyInLibrary: ownedIds.has(item.id),
      })),
    }
  } catch (error) {
    console.error("[searchIGDBForImport] Error:", error)
    return { success: false, error: "Erro ao buscar en IGDB." }
  }
}

/**
 * Imports a batch of reviewed staging games (max 25 per batch) into the user's library.
 * Multiple staging files pointing to the same game ID are merged into one LibraryEntry
 * with all their playthroughs preserved.
 */
export async function importStagingGames(items: StagingImportGame[]): Promise<
  | {
      success: true
      summary: {
        importedGames: number
        mergedGames: number
        skippedGames: number
        importedPlaythroughs: number
        importedMedia: number
        createdEntryIds: string[]
        createdLocalGameIds: string[]
      }
    }
  | { success: false; error: string }
> {
  try {
    const authResult = await requireActionUser()
    if (!authResult.ok) return { success: false, error: authResult.error }
    const userId = authResult.user.id

    const limitResult = await rateLimit(`import:${userId}`, 15, 60_000)
    if (!limitResult.allowed) {
      return { success: false, error: rateLimitError(limitResult.retryAfterSeconds).error }
    }

    if (!Array.isArray(items) || items.length === 0 || items.length > 25) {
      return { success: false, error: "Envía entre 1 e 25 xogos por lote." }
    }

    let importedGames = 0
    let mergedGames = 0
    let skippedGames = 0
    let importedPlaythroughs = 0
    let importedMedia = 0
    const createdEntryIds: string[] = []
    const createdLocalGameIds = new Set<string>()

    await prisma.$transaction(async (tx) => {
      const storeCache = new Map<string, string>()
      const planCache = new Map<string, string>()
      const customPlatformCache = new Set<string>()

      const existingCustomPlatforms = await tx.customPlatform.findMany({
        where: { userId },
        select: { name: true },
      })
      for (const cp of existingCustomPlatforms) {
        customPlatformCache.add(cp.name.toLowerCase())
      }

      const ensureCustomPlatform = async (platform: string) => {
        const key = platform.toLowerCase()
        if (STANDARD_PLATFORM_SET.has(key) || customPlatformCache.has(key)) return
        await tx.customPlatform.create({ data: { name: platform, userId } })
        customPlatformCache.add(key)
      }

      const resolveStoreId = async (name?: string | null): Promise<string | null> => {
        const clean = normalizeTextInput(name, MAX_ENTITY_NAME_LENGTH)
        if (!clean) return null
        const key = clean.toLowerCase()
        if (storeCache.has(key)) return storeCache.get(key)!
        const existing = await tx.store.findFirst({
          where: { name: { equals: clean, mode: "insensitive" }, OR: [{ isDefault: true }, { userId }] },
          select: { id: true },
        })
        if (existing) {
          storeCache.set(key, existing.id)
          return existing.id
        }
        const created = await tx.store.create({ data: { name: clean, isDefault: false, userId }, select: { id: true } })
        storeCache.set(key, created.id)
        return created.id
      }

      const resolvePlanId = async (name?: string | null): Promise<string | null> => {
        const clean = normalizeTextInput(name, MAX_ENTITY_NAME_LENGTH)
        if (!clean) return null
        const key = clean.toLowerCase()
        if (planCache.has(key)) return planCache.get(key)!
        const existing = await tx.plan.findFirst({
          where: { name: { equals: clean, mode: "insensitive" }, OR: [{ isDefault: true }, { userId }] },
          select: { id: true },
        })
        if (existing) {
          planCache.set(key, existing.id)
          return existing.id
        }
        const created = await tx.plan.create({ data: { name: clean, isDefault: false, userId }, select: { id: true } })
        planCache.set(key, created.id)
        return created.id
      }

      // Track entries created in THIS batch so 2 files for the same IGDB game merge cleanly
      const batchEntryIds = new Map<string, string>()

      for (const item of items) {
        const rawTitle = normalizeTextInput(item.igdbGame?.title || item.title, 200)
        if (!rawTitle) continue

        let gameId: string
        let appliedLocalCover = false
        const cleanIgdbId = normalizeTextInput(item.igdbGame?.id, 64)
        if (cleanIgdbId && item.igdbGame) {
          gameId = cleanIgdbId
          const parsedRelease =
            item.igdbGame.firstReleaseDate && !Number.isNaN(Date.parse(item.igdbGame.firstReleaseDate))
              ? new Date(item.igdbGame.firstReleaseDate)
              : null

          await tx.game.upsert({
            where: { id: gameId },
            create: {
              id: gameId,
              title: rawTitle,
              coverUrl: sanitizeHttpsUrl(item.igdbGame.coverUrl),
              firstReleaseDate: parsedRelease,
            },
            update: {},
          })
        } else {
          const matchedGame = await tx.game.findFirst({
            where: { title: { equals: rawTitle, mode: "insensitive" } },
            select: { id: true },
          })
          gameId = matchedGame?.id ?? slugId("md", rawTitle)
          const localCoverUrl = sanitizeLocalUploadUrl(item.uploadedCoverUrl)
          if (!matchedGame) {
            await tx.game.upsert({
              where: { id: gameId },
              create: { id: gameId, title: rawTitle, coverUrl: localCoverUrl },
              update: {},
            })
            createdLocalGameIds.add(gameId)
            appliedLocalCover = Boolean(localCoverUrl)
          } else if (localCoverUrl) {
            const updated = await tx.game.updateMany({
              where: { id: gameId, coverUrl: null },
              data: { coverUrl: localCoverUrl },
            })
            appliedLocalCover = updated.count > 0
          }
        }
        if (appliedLocalCover) importedMedia++

        const quickNotes = normalizeTextInput(item.quickNotes, 40_000)
        const ownership: OwnershipStatus | null = isOwnershipStatus(item.ownership) ? item.ownership : null

        let entryId = batchEntryIds.get(gameId)
        if (entryId) {
          // Same game appeared in another file of this batch -> merge notes/favorite/ownership and append playthroughs
          const current = await tx.libraryEntry.findUnique({
            where: { id: entryId },
            select: { quickNotes: true, isFavorite: true, ownership: true },
          })
          const mergedNotes = [current?.quickNotes, quickNotes].filter(Boolean).join("\n\n---\n\n") || null
          await tx.libraryEntry.update({
            where: { id: entryId },
            data: {
              isFavorite: Boolean(current?.isFavorite || item.isFavorite),
              ownership: current?.ownership ?? ownership,
              quickNotes: mergedNotes?.slice(0, 40_000) ?? null,
            },
          })
          mergedGames++
        } else {
          const existingEntry = await tx.libraryEntry.findUnique({
            where: { userId_gameId: { userId, gameId } },
            select: { id: true },
          })
          if (existingEntry) {
            skippedGames++
            continue
          }

          const createdEntry = await tx.libraryEntry.create({
            data: {
              userId,
              gameId,
              ownership,
              isFavorite: Boolean(item.isFavorite),
              quickNotes,
            },
            select: { id: true },
          })
          entryId = createdEntry.id
          batchEntryIds.set(gameId, entryId)
          createdEntryIds.push(entryId)
          importedGames++
        }

        if (quickNotes) importedMedia += countLocalUploadsInMarkdown(quickNotes)

        const galleryUrls = sanitizeLocalUploadUrls(item.uploadedGalleryUrls)
        if (galleryUrls.length > 0) {
          await tx.libraryImage.createMany({
            data: galleryUrls.map((url) => ({ libraryEntryId: entryId, url })),
          })
          importedMedia += galleryUrls.length
        }

        const journalContent = item.journalReviewEntry
          ? normalizeTextInput(item.journalReviewEntry.content, 40_000)
          : null
        const journalIsReview = Boolean(item.journalReviewEntry?.isReview)
        let journalCreated = false

        for (const pt of item.playthroughs ?? []) {
          if (pt.status === "WISH") continue
          const status: PlaythroughStatus = isPlaythroughStatus(pt.status) ? pt.status : "NOT_STARTED"
          const platform = normalizeTextInput(pt.platform, MAX_ENTITY_NAME_LENGTH) || "PC"
          await ensureCustomPlatform(platform)

          const includedInPlan = Boolean(pt.includedInPlan)
          const purchaseStoreId = includedInPlan ? null : await resolveStoreId(pt.storeName)
          const saleStoreId = includedInPlan ? null : await resolveStoreId(pt.saleStoreName)
          const planId = includedInPlan ? await resolvePlanId(pt.planName) : null
          const companionIds = await resolveCompanionIds(userId, pt.companions, tx)

          const createdPlaythrough = await tx.playthrough.create({
            data: {
              libraryEntryId: entryId,
              status,
              platform,
              startDate: normalizePartialDateString(pt.startDate),
              endDate: normalizePartialDateString(pt.endDate),
              purchaseDate: includedInPlan ? null : normalizePartialDateString(pt.purchaseDate),
              rating: normalizeRating(pt.rating),
              review: normalizeTextInput(pt.review, 20_000),
              purchasePrice: includedInPlan ? null : normalizePrice(pt.purchasePrice),
              purchaseStoreId,
              salePrice: includedInPlan ? null : normalizePrice(pt.salePrice),
              saleStoreId,
              saleDate: includedInPlan ? null : normalizePartialDateString(pt.saleDate),
              includedInPlan,
              planId,
              ...(companionIds.length > 0
                ? { companions: { create: companionConnections(companionIds) } }
                : {}),
            },
            select: { id: true },
          })
          importedPlaythroughs++

          if (journalContent && !journalCreated) {
            await tx.playthroughJournalEntry.create({
              data: {
                playthroughId: createdPlaythrough.id,
                content: journalContent,
                isReview: journalIsReview,
                privacyLevel: "PRIVATE",
              },
            })
            importedMedia += countLocalUploadsInMarkdown(journalContent)
            journalCreated = true
          }
        }
      }
    })

    revalidateSettingsPaths(userId, { includeLibrary: true })
    revalidatePath("/")
    revalidatePath("/stats")

    return {
      success: true,
      summary: {
        importedGames,
        mergedGames,
        skippedGames,
        importedPlaythroughs,
        importedMedia,
        createdEntryIds,
        createdLocalGameIds: Array.from(createdLocalGameIds),
      },
    }
  } catch (error) {
    console.error("[importStagingGames] Error:", error)
    return { success: false, error: "Erro ao importar os xogos seleccionados." }
  }
}

/**
 * Reverts a cancelled or failed import run: removes all LibraryEntry records created
 * during the run (cascading to playthroughs, journal entries, and gallery rows),
 * prunes orphan local `md-*` games, and deletes unreferenced uploaded files from disk.
 */
export async function rollbackImportRun(input: {
  entryIds?: string[]
  localGameIds?: string[]
  uploadedUrls?: string[]
}): Promise<{ success: boolean; deletedEntries: number; deletedFiles: number; error?: string }> {
  try {
    const authResult = await requireActionUser()
    if (!authResult.ok) {
      return { success: false, deletedEntries: 0, deletedFiles: 0, error: authResult.error }
    }
    const userId = authResult.user.id

    const entryIds = Array.isArray(input.entryIds)
      ? Array.from(new Set(input.entryIds.filter((id): id is string => typeof id === "string" && id.length > 0))).slice(0, 500)
      : []
    const localGameIds = Array.isArray(input.localGameIds)
      ? Array.from(
          new Set(
            input.localGameIds.filter(
              (id): id is string => typeof id === "string" && id.startsWith("md-") && id.length <= 80
            )
          )
        ).slice(0, 500)
      : []
    const uploadedUrls = sanitizeLocalUploadUrls(input.uploadedUrls)

    let deletedEntries = 0
    await prisma.$transaction(async (tx) => {
      if (entryIds.length > 0) {
        const res = await tx.libraryEntry.deleteMany({
          where: { id: { in: entryIds }, userId },
        })
        deletedEntries = res.count
      }

      if (localGameIds.length > 0) {
        await tx.game.deleteMany({
          where: {
            id: { in: localGameIds },
            libraryEntries: { none: {} },
          },
        })
      }
    })

    let deletedFiles = 0
    if (uploadedUrls.length > 0) {
      const [usedImages, usedCovers, usedJournalImages, usedAvatars] = await Promise.all([
        prisma.libraryImage.findMany({
          where: { url: { in: uploadedUrls } },
          select: { url: true },
        }),
        prisma.game.findMany({
          where: { coverUrl: { in: uploadedUrls } },
          select: { coverUrl: true },
        }),
        prisma.playthroughJournalEntry.findMany({
          where: { imageUrl: { in: uploadedUrls } },
          select: { imageUrl: true },
        }),
        prisma.user.findMany({
          where: { avatarUrl: { in: uploadedUrls } },
          select: { avatarUrl: true },
        }),
      ])

      const stillReferenced = new Set<string>()
      for (const r of usedImages) stillReferenced.add(r.url)
      for (const r of usedCovers) if (r.coverUrl) stillReferenced.add(r.coverUrl)
      for (const r of usedJournalImages) if (r.imageUrl) stillReferenced.add(r.imageUrl)
      for (const r of usedAvatars) if (r.avatarUrl) stillReferenced.add(r.avatarUrl)

      const removable = uploadedUrls.filter((url) => !stillReferenced.has(url))
      await Promise.allSettled(removable.map((url) => deleteLocalUpload(url)))
      deletedFiles = removable.length
    }

    if (deletedEntries > 0) {
      revalidateSettingsPaths(userId, { includeLibrary: true })
      revalidatePath("/")
      revalidatePath("/stats")
    }

    return { success: true, deletedEntries, deletedFiles }
  } catch (error) {
    console.error("[rollbackImportRun] Error:", error)
    return {
      success: false,
      deletedEntries: 0,
      deletedFiles: 0,
      error: "Erro ao reverter a importación.",
    }
  }
}
