"use server"

import { prisma } from "@/lib/prisma"
import { syncGameMetadataIfMissing } from "@/lib/api/games"
import { requireActionUser } from "@/lib/action-helpers"
import { revalidateLibraryGame } from "@/lib/revalidate"
import { companionConnections, resolveCompanionIds } from "@/lib/playthrough-companions"
import { deleteLocalUpload } from "@/lib/storage"
import {
  isOtherAcquisitionType,
  isPlaythroughStatus,
  isValidDateInput,
  isValidDateRange,
  MAX_ENTITY_NAME_LENGTH,
  normalizeExtraExpenses,
  normalizeOtherAcquisition,
  normalizePartialDateString,
  normalizePrice,
  normalizeRating,
  normalizeSharePercent,
  normalizeTextInput,
} from "@/lib/validation"
import type { OtherAcquisitionType, PlaythroughStatus } from "@generated/prisma/enums"

export interface ActionResponse {
  success: boolean
  error?: string
  playthroughId?: string
}

export interface AddGameData {
  status: "WISH" | PlaythroughStatus
  platform: string
  startDate?: string
  endDate?: string
  rating?: number
  publicReview?: string
  // Pricing
  isPhysical?: boolean
  purchaseGifted?: boolean
  purchasePrice?: number
  purchaseSharePercent?: number | null
  purchaseStoreId?: string
  purchaseDate?: string
  saleGifted?: boolean
  salePrice?: number
  saleSharePercent?: number | null
  saleStoreId?: string
  saleDate?: string
  extraExpenses?: number[]
  // Subscription plan
  includedInPlan?: boolean
  planId?: string
  // Other non-purchase acquisition
  otherAcquisition?: OtherAcquisitionType | null
  companions?: string[]
}

function toNullableString(value: string | null | undefined): string | null {
  const trimmed = value?.trim()
  return trimmed ? trimmed : null
}

const LOCAL_UPLOAD_MD_RE = /!\[[^\]]*\]\((\/uploads\/[a-zA-Z0-9._-]+)\)/g

function extractLocalUploads(text: string | null | undefined): string[] {
  if (!text) return []
  return Array.from(text.matchAll(LOCAL_UPLOAD_MD_RE), (m) => m[1])
}

/**
 * Verifies that the given store/plan ids either are global defaults or belong
 * to the user, so playthroughs cannot reference other users' custom entities.
 */
async function validateStoreAndPlanOwnership(
  userId: string,
  storeIds: (string | null)[],
  planId: string | null
): Promise<boolean> {
  const requestedStoreIds = Array.from(
    new Set(storeIds.filter((id): id is string => Boolean(id)))
  )

  const [accessibleStores, accessiblePlans] = await Promise.all([
    requestedStoreIds.length > 0
      ? prisma.store.count({
          where: {
            id: { in: requestedStoreIds },
            OR: [{ isDefault: true }, { userId }],
          },
        })
      : Promise.resolve(0),
    planId
      ? prisma.plan.count({
          where: {
            id: planId,
            OR: [{ isDefault: true }, { userId }],
          },
        })
      : Promise.resolve(1),
  ])

  if (requestedStoreIds.length > 0 && accessibleStores !== requestedStoreIds.length) {
    return false
  }
  if (planId && accessiblePlans !== 1) {
    return false
  }

  return true
}

export async function addGameToLibrary(gameId: string, data: AddGameData): Promise<ActionResponse> {
  try {
    const authResult = await requireActionUser()
    if (!authResult.ok) {
      return { success: false, error: authResult.error }
    }
    const { user } = authResult

    if (data.status !== "WISH" && !isPlaythroughStatus(data.status)) {
      return { success: false, error: "Estado non válido." }
    }
    if (
      !isValidDateInput(data.startDate, true) ||
      !isValidDateInput(data.endDate, true) ||
      !isValidDateInput(data.purchaseDate) ||
      !isValidDateInput(data.saleDate)
    ) {
      return { success: false, error: "Unha das datas non é válida." }
    }
    if (!isValidDateRange(data.startDate, data.endDate)) {
      return { success: false, error: "A data de fin non pode ser anterior á de inicio." }
    }

    let game = await prisma.game.findUnique({
      where: { id: gameId },
      select: { id: true },
    })
    if (!game && /^\d+$/.test(gameId)) {
      const synced = await syncGameMetadataIfMissing(gameId)
      if (synced) {
        game = { id: synced.id }
      }
    }
    if (!game) {
      return { success: false, error: "O xogo non existe no catálogo." }
    }

    const normalizedReview = normalizeTextInput(data.publicReview)
    const normalizedRating = normalizeRating(data.rating)

    if (data.otherAcquisition != null && !isOtherAcquisitionType(data.otherAcquisition)) {
      return { success: false, error: "Tipo de adquisición non válido." }
    }

    const includedInPlan = Boolean(data.includedInPlan)
    const otherAcquisition = includedInPlan ? null : normalizeOtherAcquisition(data.otherAcquisition)
    const isNonPurchase = includedInPlan || otherAcquisition !== null
    const purchaseGifted = !isNonPurchase && Boolean(data.purchaseGifted)
    const saleGifted = !isNonPurchase && Boolean(data.saleGifted)
    const purchaseStoreId = isNonPurchase || purchaseGifted ? null : toNullableString(data.purchaseStoreId)
    const saleStoreId = isNonPurchase || saleGifted ? null : toNullableString(data.saleStoreId)
    const planId = includedInPlan ? toNullableString(data.planId) : null
    const isPhysical = isNonPurchase
      ? otherAcquisition === "ALREADY_OWNED"
      : data.isPhysical !== false

    const ownershipOk = await validateStoreAndPlanOwnership(
      user.id,
      [purchaseStoreId, saleStoreId],
      planId
    )
    if (!ownershipOk) {
      return { success: false, error: "Tenda ou plan non válidos." }
    }

    // Find or create the LibraryEntry atomically; never overwrite an existing
    // overall rating/review when adding another playthrough.
    const libraryEntry = await prisma.libraryEntry.upsert({
      where: {
        userId_gameId: {
          userId: user.id,
          gameId,
        },
      },
      create: {
        userId: user.id,
        gameId,
        rating: normalizedRating,
        publicReview: normalizedReview,
      },
      update: {},
    })

    const shouldFillRating = libraryEntry.rating === null && normalizedRating !== null
    const shouldFillReview = !libraryEntry.publicReview && normalizedReview !== null
    if (shouldFillRating || shouldFillReview) {
      await prisma.libraryEntry.update({
        where: { id: libraryEntry.id },
        data: {
          ...(shouldFillRating ? { rating: normalizedRating } : {}),
          ...(shouldFillReview ? { publicReview: normalizedReview } : {}),
        },
      })
    }

    // 2. Create the Playthrough only if status is NOT "WISH"
    let createdPlaythroughId: string | undefined
    if (data.status !== "WISH") {
      const normalizedPlatform =
        normalizeTextInput(data.platform, MAX_ENTITY_NAME_LENGTH) || "PC"
      const companionIds = await resolveCompanionIds(user.id, data.companions)
      const created = await prisma.playthrough.create({
        data: {
          libraryEntryId: libraryEntry.id,
          status: data.status,
          platform: normalizedPlatform,
          startDate: normalizePartialDateString(data.startDate),
          endDate: normalizePartialDateString(data.endDate),
          rating: normalizedRating,
          review: normalizedReview,
          isPhysical,
          purchaseGifted,
          purchasePrice: isNonPurchase || purchaseGifted ? null : normalizePrice(data.purchasePrice),
          purchaseSharePercent:
            isNonPurchase || purchaseGifted ? null : normalizeSharePercent(data.purchaseSharePercent),
          purchaseStoreId,
          purchaseDate: isNonPurchase ? null : normalizePartialDateString(data.purchaseDate),
          saleGifted,
          salePrice: isNonPurchase || saleGifted ? null : normalizePrice(data.salePrice),
          saleSharePercent:
            isNonPurchase || saleGifted ? null : normalizeSharePercent(data.saleSharePercent),
          saleStoreId,
          saleDate: isNonPurchase ? null : normalizePartialDateString(data.saleDate),
          extraExpenses: isNonPurchase ? [] : normalizeExtraExpenses(data.extraExpenses),
          includedInPlan,
          planId,
          otherAcquisition,
          ...(companionIds.length > 0
            ? { companions: { create: companionConnections(companionIds) } }
            : {}),
        },
      })
      createdPlaythroughId = created.id
    }

    revalidateLibraryGame(gameId, { userId: user.id })

    return { success: true, playthroughId: createdPlaythroughId }
  } catch (error) {
    console.error("[addGameToLibrary] Error:", error)
    return { success: false, error: "Non se puido engadir á biblioteca. Téntao de novo." }
  }
}

export async function removeGameFromLibrary(gameId: string): Promise<ActionResponse> {
  try {
    const authResult = await requireActionUser()
    if (!authResult.ok) {
      return { success: false, error: authResult.error }
    }
    const { user } = authResult

    const libraryEntry = await prisma.libraryEntry.findUnique({
      where: {
        userId_gameId: {
          userId: user.id,
          gameId,
        },
      },
      select: {
        id: true,
        quickNotes: true,
        images: { select: { url: true } },
        gameCanvas: { select: { images: { select: { url: true } } } },
        journalEntry: { select: { images: { select: { localUrl: true } } } },
        playthroughs: {
          select: {
            journalEntries: { select: { imageUrl: true, content: true } },
          },
        },
      },
    })

    if (!libraryEntry) {
      return { success: false, error: "O xogo non está na biblioteca." }
    }

    const uploadUrlsToDelete: (string | null)[] = [
      ...extractLocalUploads(libraryEntry.quickNotes),
      ...libraryEntry.images.map((img) => img.url),
      ...(libraryEntry.gameCanvas?.images.map((img) => img.url) ?? []),
      ...(libraryEntry.journalEntry?.images.map((img) => img.localUrl) ?? []),
      ...libraryEntry.playthroughs.flatMap((pt) =>
        pt.journalEntries.flatMap((entry) => [entry.imageUrl, ...extractLocalUploads(entry.content)])
      ),
    ]

    await prisma.libraryEntry.delete({
      where: { id: libraryEntry.id },
    })

    await Promise.all(uploadUrlsToDelete.map((url) => deleteLocalUpload(url)))

    revalidateLibraryGame(gameId, { userId: user.id })

    return { success: true }
  } catch (error) {
    console.error("[removeGameFromLibrary] Error:", error)
    return { success: false, error: "Non se puido eliminar da biblioteca." }
  }
}

export async function updateLibraryReview(
  gameId: string,
  rating: number | null,
  publicReview: string | null
): Promise<ActionResponse> {
  try {
    const authResult = await requireActionUser()
    if (!authResult.ok) {
      return { success: false, error: authResult.error }
    }
    const { user } = authResult

    const libraryEntry = await prisma.libraryEntry.findUnique({
      where: {
        userId_gameId: {
          userId: user.id,
          gameId,
        },
      },
    })

    if (!libraryEntry) {
      return { success: false, error: "O xogo non está na biblioteca." }
    }

    await prisma.libraryEntry.update({
      where: { id: libraryEntry.id },
      data: {
        rating: normalizeRating(rating),
        publicReview: normalizeTextInput(publicReview),
      },
    })

    revalidateLibraryGame(gameId, { userId: user.id, includeHome: false })

    return { success: true }
  } catch (error) {
    console.error("[updateLibraryReview] Error:", error)
    return { success: false, error: "Non se puido actualizar a valoración." }
  }
}

export interface UpdatePlaythroughData {
  status: PlaythroughStatus
  platform: string
  startDate?: string | null
  endDate?: string | null
  rating?: number | null
  review?: string | null
  isPhysical?: boolean
  purchaseGifted?: boolean
  purchasePrice?: number | null
  purchaseSharePercent?: number | null
  purchaseStoreId?: string | null
  purchaseDate?: string | null
  saleGifted?: boolean
  salePrice?: number | null
  saleSharePercent?: number | null
  saleStoreId?: string | null
  saleDate?: string | null
  extraExpenses?: number[]
  includedInPlan?: boolean
  planId?: string | null
  otherAcquisition?: OtherAcquisitionType | null
  companions?: string[]
}

export async function updatePlaythrough(
  playthroughId: string,
  gameId: string,
  data: UpdatePlaythroughData
): Promise<ActionResponse> {
  try {
    const authResult = await requireActionUser()
    if (!authResult.ok) {
      return { success: false, error: authResult.error }
    }
    const { user } = authResult

    if (!isPlaythroughStatus(data.status)) {
      return { success: false, error: "Estado non válido." }
    }
    if (
      !isValidDateInput(data.startDate, true) ||
      !isValidDateInput(data.endDate, true) ||
      !isValidDateInput(data.purchaseDate) ||
      !isValidDateInput(data.saleDate)
    ) {
      return { success: false, error: "Unha das datas non é válida." }
    }
    if (data.otherAcquisition != null && !isOtherAcquisitionType(data.otherAcquisition)) {
      return { success: false, error: "Tipo de adquisición non válido." }
    }

    const playthrough = await prisma.playthrough.findUnique({
      where: { id: playthroughId },
      select: {
        id: true,
        includedInPlan: true,
        otherAcquisition: true,
        isPhysical: true,
        purchaseGifted: true,
        purchaseStoreId: true,
        saleGifted: true,
        saleStoreId: true,
        planId: true,
        platform: true,
        startDate: true,
        endDate: true,
        rating: true,
        review: true,
        purchasePrice: true,
        purchaseSharePercent: true,
        purchaseDate: true,
        salePrice: true,
        saleSharePercent: true,
        saleDate: true,
        extraExpenses: true,
        libraryEntry: {
          select: { userId: true, gameId: true },
        },
      },
    })

    if (!playthrough || playthrough.libraryEntry.userId !== user.id) {
      return { success: false, error: "Non tes permisos para modificar esta partida." }
    }

    const verifiedGameId = playthrough.libraryEntry.gameId || gameId

    const nextIncludedInPlan =
      data.includedInPlan !== undefined ? data.includedInPlan : playthrough.includedInPlan
    const nextOtherAcquisition = nextIncludedInPlan
      ? null
      : data.otherAcquisition !== undefined
        ? normalizeOtherAcquisition(data.otherAcquisition)
        : playthrough.otherAcquisition
    const isNonPurchase = nextIncludedInPlan || nextOtherAcquisition !== null
    const nextPurchaseGifted = isNonPurchase
      ? false
      : data.purchaseGifted !== undefined
        ? Boolean(data.purchaseGifted)
        : playthrough.purchaseGifted
    const nextSaleGifted = isNonPurchase
      ? false
      : data.saleGifted !== undefined
        ? Boolean(data.saleGifted)
        : playthrough.saleGifted

    const nextPurchaseStoreId =
      isNonPurchase || nextPurchaseGifted
        ? null
        : data.purchaseStoreId !== undefined
          ? toNullableString(data.purchaseStoreId)
          : playthrough.purchaseStoreId
    const nextSaleStoreId =
      isNonPurchase || nextSaleGifted
        ? null
        : data.saleStoreId !== undefined
          ? toNullableString(data.saleStoreId)
          : playthrough.saleStoreId
    const nextPlanId = nextIncludedInPlan
      ? data.planId !== undefined
        ? toNullableString(data.planId)
        : playthrough.planId
      : null
    const nextIsPhysical = isNonPurchase
      ? nextOtherAcquisition === "ALREADY_OWNED"
      : data.isPhysical !== undefined
        ? Boolean(data.isPhysical)
        : playthrough.isPhysical !== false

    const nextStartDate =
      data.startDate !== undefined
        ? normalizePartialDateString(data.startDate)
        : playthrough.startDate
    const nextEndDate =
      data.endDate !== undefined
        ? normalizePartialDateString(data.endDate)
        : playthrough.endDate
    if (!isValidDateRange(nextStartDate, nextEndDate)) {
      return { success: false, error: "A data de fin non pode ser anterior á de inicio." }
    }

    const ownershipOk = await validateStoreAndPlanOwnership(
      user.id,
      [nextPurchaseStoreId, nextSaleStoreId],
      nextPlanId
    )
    if (!ownershipOk) {
      return { success: false, error: "Tenda ou plan non válidos." }
    }

    const companionIds =
      data.companions === undefined
        ? null
        : await resolveCompanionIds(user.id, data.companions)

    await prisma.playthrough.update({
      where: { id: playthroughId },
      data: {
        status: data.status,
        platform:
          normalizeTextInput(data.platform, MAX_ENTITY_NAME_LENGTH) ||
          playthrough.platform ||
          "PC",
        startDate: nextStartDate,
        endDate: nextEndDate,
        rating: data.rating !== undefined ? normalizeRating(data.rating) : playthrough.rating,
        review: data.review !== undefined ? normalizeTextInput(data.review) : playthrough.review,
        includedInPlan: nextIncludedInPlan,
        planId: nextPlanId,
        otherAcquisition: nextOtherAcquisition,
        isPhysical: nextIsPhysical,
        purchaseGifted: nextPurchaseGifted,
        purchasePrice:
          isNonPurchase || nextPurchaseGifted
            ? null
            : data.purchasePrice !== undefined
              ? normalizePrice(data.purchasePrice)
              : playthrough.purchasePrice,
        purchaseSharePercent:
          isNonPurchase || nextPurchaseGifted
            ? null
            : data.purchaseSharePercent !== undefined
              ? normalizeSharePercent(data.purchaseSharePercent)
              : playthrough.purchaseSharePercent,
        purchaseStoreId: nextPurchaseStoreId,
        purchaseDate: isNonPurchase
          ? null
          : data.purchaseDate !== undefined
            ? normalizePartialDateString(data.purchaseDate)
            : playthrough.purchaseDate,
        saleGifted: nextSaleGifted,
        salePrice:
          isNonPurchase || nextSaleGifted
            ? null
            : data.salePrice !== undefined
              ? normalizePrice(data.salePrice)
              : playthrough.salePrice,
        saleSharePercent:
          isNonPurchase || nextSaleGifted
            ? null
            : data.saleSharePercent !== undefined
              ? normalizeSharePercent(data.saleSharePercent)
              : playthrough.saleSharePercent,
        saleStoreId: nextSaleStoreId,
        saleDate: isNonPurchase
          ? null
          : data.saleDate !== undefined
            ? normalizePartialDateString(data.saleDate)
            : playthrough.saleDate,
        extraExpenses: isNonPurchase
          ? []
          : data.extraExpenses !== undefined
            ? normalizeExtraExpenses(data.extraExpenses)
            : playthrough.extraExpenses,
        ...(companionIds !== null
          ? {
              companions: {
                deleteMany: {},
                create: companionConnections(companionIds),
              },
            }
          : {}),
      },
    })

    revalidateLibraryGame(verifiedGameId, { userId: user.id, playthroughId })

    return { success: true }
  } catch (error) {
    console.error("[updatePlaythrough] Error:", error)
    return { success: false, error: "Erro ao actualizar a partida." }
  }
}

export async function updatePlaythroughRating(
  playthroughId: string,
  gameId: string,
  rating: number | null,
  review?: string | null
): Promise<ActionResponse> {
  try {
    const authResult = await requireActionUser()
    if (!authResult.ok) {
      return { success: false, error: authResult.error }
    }
    const { user } = authResult

    const playthrough = await prisma.playthrough.findUnique({
      where: { id: playthroughId },
      select: {
        id: true,
        libraryEntryId: true,
        libraryEntry: {
          select: { userId: true, gameId: true, rating: true },
        },
      },
    })

    if (!playthrough || playthrough.libraryEntry.userId !== user.id) {
      return { success: false, error: "Non tes permisos para valorar esta partida." }
    }

    const verifiedGameId = playthrough.libraryEntry.gameId || gameId
    const normalizedRating = normalizeRating(rating)

    await prisma.playthrough.update({
      where: { id: playthroughId },
      data: {
        rating: normalizedRating,
        ...(review !== undefined ? { review: normalizeTextInput(review) } : {}),
      },
    })

    // If the parent libraryEntry has no overall rating yet, sync it cleanly
    if (normalizedRating !== null && playthrough.libraryEntry.rating === null) {
      await prisma.libraryEntry.update({
        where: { id: playthrough.libraryEntryId },
        data: { rating: normalizedRating },
      })
    }

    revalidateLibraryGame(verifiedGameId, { userId: user.id, playthroughId, includeHome: false })

    return { success: true }
  } catch (error) {
    console.error("[updatePlaythroughRating] Error:", error)
    return { success: false, error: "Non se puido gardar a valoración da partida." }
  }
}

export async function deletePlaythrough(
  playthroughId: string,
  gameId: string
): Promise<ActionResponse> {
  try {
    const authResult = await requireActionUser()
    if (!authResult.ok) {
      return { success: false, error: authResult.error }
    }
    const { user } = authResult

    const playthrough = await prisma.playthrough.findUnique({
      where: { id: playthroughId },
      select: {
        id: true,
        libraryEntry: {
          select: { userId: true, gameId: true },
        },
        journalEntries: {
          select: { imageUrl: true, content: true },
        },
      },
    })

    if (!playthrough || playthrough.libraryEntry.userId !== user.id) {
      return { success: false, error: "Non tes permisos para eliminar esta partida." }
    }

    const verifiedGameId = playthrough.libraryEntry.gameId || gameId
    const uploadUrlsToDelete = playthrough.journalEntries.flatMap((entry) => [
      entry.imageUrl,
      ...extractLocalUploads(entry.content),
    ])

    await prisma.playthrough.delete({
      where: { id: playthroughId },
    })

    await Promise.all(uploadUrlsToDelete.map((url) => deleteLocalUpload(url)))

    revalidateLibraryGame(verifiedGameId, { userId: user.id })

    return { success: true }
  } catch (error) {
    console.error("[deletePlaythrough] Error:", error)
    return { success: false, error: "Erro ao eliminar a partida." }
  }
}

export async function toggleFavoriteGame(
  gameId: string
): Promise<ActionResponse & { isFavorite?: boolean }> {
  try {
    const authResult = await requireActionUser()
    if (!authResult.ok) {
      return { success: false, error: authResult.error }
    }
    const { user } = authResult

    const entry = await prisma.libraryEntry.findUnique({
      where: { userId_gameId: { userId: user.id, gameId } },
      select: { id: true, isFavorite: true },
    })

    if (!entry) {
      return { success: false, error: "O xogo non está na biblioteca." }
    }

    const updated = await prisma.libraryEntry.update({
      where: { id: entry.id },
      data: { isFavorite: !entry.isFavorite },
      select: { isFavorite: true },
    })

    revalidateLibraryGame(gameId, { userId: user.id })
    return { success: true, isFavorite: updated.isFavorite }
  } catch (error) {
    console.error("[toggleFavoriteGame] Error:", error)
    return { success: false, error: "Erro ao actualizar favorito." }
  }
}

export async function resumePlaythrough(playthroughId: string): Promise<ActionResponse> {
  try {
    const authResult = await requireActionUser()
    if (!authResult.ok) {
      return { success: false, error: authResult.error }
    }
    const { user } = authResult

    const playthrough = await prisma.playthrough.findUnique({
      where: { id: playthroughId },
      select: {
        id: true,
        status: true,
        libraryEntry: { select: { userId: true, gameId: true } },
      },
    })

    if (!playthrough || playthrough.libraryEntry.userId !== user.id) {
      return { success: false, error: "Non tes permisos para retomar esta partida." }
    }

    await prisma.playthrough.update({
      where: { id: playthroughId },
      data: { status: "PLAYING" },
    })

    revalidateLibraryGame(playthrough.libraryEntry.gameId, { userId: user.id, playthroughId })
    return { success: true }
  } catch (error) {
    console.error("[resumePlaythrough] Error:", error)
    return { success: false, error: "Erro ao retomar a partida." }
  }
}
