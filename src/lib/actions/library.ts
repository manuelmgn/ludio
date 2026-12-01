"use server"

import { prisma } from "@/lib/prisma"
import { getAuthenticatedUser } from "@/lib/auth-user"
import {
  isPlaythroughStatus,
  normalizeDateString,
  normalizePrice,
  normalizeRating,
  normalizeTextInput,
} from "@/lib/validation"
import type { PlaythroughStatus } from "@generated/prisma/enums"
import { revalidatePath } from "next/cache"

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
  purchasePrice?: number
  purchaseStoreId?: string
  purchaseDate?: string
  salePrice?: number
  saleStoreId?: string
  saleDate?: string
  // Subscription plan
  includedInPlan?: boolean
  planId?: string
}

function toNullableString(value: string | null | undefined): string | null {
  const trimmed = value?.trim()
  return trimmed ? trimmed : null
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
  const requestedStoreIds = storeIds.filter((id): id is string => Boolean(id))

  if (requestedStoreIds.length > 0) {
    const accessibleStores = await prisma.store.count({
      where: {
        id: { in: requestedStoreIds },
        OR: [{ isDefault: true }, { userId }],
      },
    })
    if (accessibleStores !== requestedStoreIds.length) return false
  }

  if (planId) {
    const accessiblePlans = await prisma.plan.count({
      where: {
        id: planId,
        OR: [{ isDefault: true }, { userId }],
      },
    })
    if (accessiblePlans !== 1) return false
  }

  return true
}

export async function addGameToLibrary(gameId: string, data: AddGameData): Promise<ActionResponse> {
  try {
    const user = await getAuthenticatedUser()
    if (!user) {
      return { success: false, error: "Debes iniciar sesión." }
    }

    if (data.status !== "WISH" && !isPlaythroughStatus(data.status)) {
      return { success: false, error: "Estado non válido." }
    }

    const game = await prisma.game.findUnique({
      where: { id: gameId },
      select: { id: true },
    })
    if (!game) {
      return { success: false, error: "O xogo non existe no catálogo." }
    }

    const normalizedReview = normalizeTextInput(data.publicReview)
    const normalizedRating = normalizeRating(data.rating)

    const includedInPlan = Boolean(data.includedInPlan)
    const purchaseStoreId = includedInPlan ? null : toNullableString(data.purchaseStoreId)
    const saleStoreId = includedInPlan ? null : toNullableString(data.saleStoreId)
    const planId = includedInPlan ? toNullableString(data.planId) : null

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
      const created = await prisma.playthrough.create({
        data: {
          libraryEntryId: libraryEntry.id,
          status: data.status,
          platform: toNullableString(data.platform) || "PC",
          startDate: normalizeDateString(data.startDate) ?? toNullableString(data.startDate),
          endDate: normalizeDateString(data.endDate) ?? toNullableString(data.endDate),
          rating: normalizedRating,
          review: normalizedReview,
          purchasePrice: includedInPlan ? null : normalizePrice(data.purchasePrice),
          purchaseStoreId,
          purchaseDate: includedInPlan ? null : normalizeDateString(data.purchaseDate) ?? toNullableString(data.purchaseDate),
          salePrice: includedInPlan ? null : normalizePrice(data.salePrice),
          saleStoreId,
          saleDate: includedInPlan ? null : normalizeDateString(data.saleDate) ?? toNullableString(data.saleDate),
          includedInPlan,
          planId,
        },
      })
      createdPlaythroughId = created.id
    }

    revalidatePath("/library")
    revalidatePath(`/games/${gameId}`)
    revalidatePath("/dashboard")
    revalidatePath("/")

    return { success: true, playthroughId: createdPlaythroughId }
  } catch (error) {
    console.error("[addGameToLibrary] Error:", error)
    return { success: false, error: "Non se puido engadir á biblioteca. Téntao de novo." }
  }
}

export async function removeGameFromLibrary(gameId: string): Promise<ActionResponse> {
  try {
    const user = await getAuthenticatedUser()
    if (!user) {
      return { success: false, error: "Debes iniciar sesión." }
    }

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

    await prisma.libraryEntry.delete({
      where: { id: libraryEntry.id },
    })

    revalidatePath("/library")
    revalidatePath(`/games/${gameId}`)
    revalidatePath("/")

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
    const user = await getAuthenticatedUser()
    if (!user) {
      return { success: false, error: "Debes iniciar sesión." }
    }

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

    revalidatePath("/library")
    revalidatePath(`/games/${gameId}`)
    revalidatePath("/dashboard")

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
  purchasePrice?: number | null
  purchaseStoreId?: string | null
  purchaseDate?: string | null
  salePrice?: number | null
  saleStoreId?: string | null
  saleDate?: string | null
  includedInPlan?: boolean
  planId?: string | null
}

export async function updatePlaythrough(
  playthroughId: string,
  gameId: string,
  data: UpdatePlaythroughData
): Promise<ActionResponse> {
  try {
    const user = await getAuthenticatedUser()
    if (!user) {
      return { success: false, error: "Debes iniciar sesión." }
    }

    if (!isPlaythroughStatus(data.status)) {
      return { success: false, error: "Estado non válido." }
    }

    const playthrough = await prisma.playthrough.findUnique({
      where: { id: playthroughId },
      include: { libraryEntry: true },
    })

    if (!playthrough || playthrough.libraryEntry.userId !== user.id) {
      return { success: false, error: "Non tes permisos para modificar esta partida." }
    }

    const nextIncludedInPlan =
      data.includedInPlan !== undefined ? data.includedInPlan : playthrough.includedInPlan

    const nextPurchaseStoreId = nextIncludedInPlan
      ? null
      : data.purchaseStoreId !== undefined
        ? toNullableString(data.purchaseStoreId)
        : playthrough.purchaseStoreId
    const nextSaleStoreId = nextIncludedInPlan
      ? null
      : data.saleStoreId !== undefined
        ? toNullableString(data.saleStoreId)
        : playthrough.saleStoreId
    const nextPlanId = nextIncludedInPlan
      ? data.planId !== undefined
        ? toNullableString(data.planId)
        : playthrough.planId
      : null

    const ownershipOk = await validateStoreAndPlanOwnership(
      user.id,
      [nextPurchaseStoreId, nextSaleStoreId],
      nextPlanId
    )
    if (!ownershipOk) {
      return { success: false, error: "Tenda ou plan non válidos." }
    }

    await prisma.playthrough.update({
      where: { id: playthroughId },
      data: {
        status: data.status,
        platform: toNullableString(data.platform) || playthrough.platform || "PC",
        startDate: data.startDate !== undefined ? toNullableString(data.startDate) : playthrough.startDate,
        endDate: data.endDate !== undefined ? toNullableString(data.endDate) : playthrough.endDate,
        rating: data.rating !== undefined ? normalizeRating(data.rating) : playthrough.rating,
        review: data.review !== undefined ? normalizeTextInput(data.review) : playthrough.review,
        includedInPlan: nextIncludedInPlan,
        planId: nextPlanId,
        purchasePrice: nextIncludedInPlan
          ? null
          : data.purchasePrice !== undefined
            ? normalizePrice(data.purchasePrice)
            : playthrough.purchasePrice,
        purchaseStoreId: nextPurchaseStoreId,
        purchaseDate: nextIncludedInPlan
          ? null
          : data.purchaseDate !== undefined
            ? toNullableString(data.purchaseDate)
            : playthrough.purchaseDate,
        salePrice: nextIncludedInPlan
          ? null
          : data.salePrice !== undefined
            ? normalizePrice(data.salePrice)
            : playthrough.salePrice,
        saleStoreId: nextSaleStoreId,
        saleDate: nextIncludedInPlan
          ? null
          : data.saleDate !== undefined
            ? toNullableString(data.saleDate)
            : playthrough.saleDate,
      },
    })

    revalidatePath(`/games/${gameId}`)
    revalidatePath(`/games/${gameId}/playthroughs/${playthroughId}`)
    revalidatePath("/library")
    revalidatePath("/dashboard")
    revalidatePath("/")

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
    const user = await getAuthenticatedUser()
    if (!user) {
      return { success: false, error: "Debes iniciar sesión." }
    }

    const playthrough = await prisma.playthrough.findUnique({
      where: { id: playthroughId },
      include: { libraryEntry: true },
    })

    if (!playthrough || playthrough.libraryEntry.userId !== user.id) {
      return { success: false, error: "Non tes permisos para valorar esta partida." }
    }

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

    revalidatePath(`/games/${gameId}`)
    revalidatePath(`/games/${gameId}/playthroughs/${playthroughId}`)
    revalidatePath("/library")
    revalidatePath("/dashboard")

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
    const user = await getAuthenticatedUser()
    if (!user) {
      return { success: false, error: "Debes iniciar sesión." }
    }

    const playthrough = await prisma.playthrough.findUnique({
      where: { id: playthroughId },
      include: { libraryEntry: true },
    })

    if (!playthrough || playthrough.libraryEntry.userId !== user.id) {
      return { success: false, error: "Non tes permisos para eliminar esta partida." }
    }

    await prisma.playthrough.delete({
      where: { id: playthroughId },
    })

    revalidatePath(`/games/${gameId}`)
    revalidatePath("/library")
    revalidatePath("/dashboard")
    revalidatePath("/")

    return { success: true }
  } catch (error) {
    console.error("[deletePlaythrough] Error:", error)
    return { success: false, error: "Erro ao eliminar a partida." }
  }
}
