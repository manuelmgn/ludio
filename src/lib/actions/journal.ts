"use server"

import { rateLimitError, requireActionUser } from "@/lib/action-helpers"
import { prisma } from "@/lib/prisma"
import { rateLimit } from "@/lib/rate-limit"
import { revalidateGameSubpage } from "@/lib/revalidate"
import { deleteLocalUpload, uploadImage } from "@/lib/storage"
import { normalizeTextInput, parsePrivacyLevel } from "@/lib/validation"

const FORBIDDEN_JOURNAL_ERROR = "Non tes permisos para editar este diario."

export async function addPlaythroughJournalEntry(
  playthroughId: string,
  gameId: string,
  formData: FormData
) {
  let uploadedUrl: string | null = null
  try {
    const authResult = await requireActionUser()
    if (!authResult.ok) return { success: false, error: authResult.error }

    const playthrough = await prisma.playthrough.findUnique({
      where: { id: playthroughId },
      select: {
        id: true,
        libraryEntry: { select: { userId: true, gameId: true } },
      },
    })

    if (!playthrough || playthrough.libraryEntry.userId !== authResult.user.id) {
      return { success: false, error: FORBIDDEN_JOURNAL_ERROR }
    }

    const verifiedGameId = playthrough.libraryEntry.gameId || gameId

    const content = normalizeTextInput(formData.get("content") as string | null, 40_000) ?? ""
    const title = normalizeTextInput(formData.get("title") as string | null, 140)
    const isReview = formData.get("isReview") === "true"
    const image = formData.get("image") as File | null
    const privacyLevel = parsePrivacyLevel(formData.get("privacyLevel"))

    if (!content && !title && (!image || image.size === 0)) {
      return { success: false, error: "A entrada non pode estar baleira." }
    }

    if (image && image.size > 0) {
      const limitResult = await rateLimit(`upload:${authResult.user.id}`, 20, 60_000)
      if (!limitResult.allowed) {
        return { success: false, error: rateLimitError(limitResult.retryAfterSeconds).error }
      }
      uploadedUrl = await uploadImage(image)
    }

    const created = await prisma.playthroughJournalEntry.create({
      data: {
        playthroughId,
        title,
        content,
        isReview,
        imageUrl: uploadedUrl,
        privacyLevel,
      },
      select: {
        id: true,
        title: true,
        content: true,
        isReview: true,
        imageUrl: true,
        createdAt: true,
      },
    })

    revalidateGameSubpage(verifiedGameId, { playthroughId, userId: authResult.user.id })
    return { success: true, data: { ...created, createdAt: created.createdAt.toISOString() } }
  } catch (error) {
    console.error("[addPlaythroughJournalEntry] Error:", error)
    await deleteLocalUpload(uploadedUrl)
    return { success: false, error: "Erro ao gardar a entrada do diario." }
  }
}

export async function deletePlaythroughJournalEntry(
  entryId: string,
  playthroughId: string,
  gameId: string
) {
  try {
    const authResult = await requireActionUser()
    if (!authResult.ok) return { success: false, error: authResult.error }

    const entry = await prisma.playthroughJournalEntry.findUnique({
      where: { id: entryId },
      select: {
        id: true,
        playthroughId: true,
        imageUrl: true,
        playthrough: {
          select: {
            libraryEntry: { select: { userId: true, gameId: true } },
          },
        },
      },
    })

    if (!entry || entry.playthroughId !== playthroughId) {
      return { success: false, error: "Entrada non atopada." }
    }

    if (entry.playthrough.libraryEntry.userId !== authResult.user.id) {
      return { success: false, error: "Non tes permisos para eliminar esta entrada." }
    }

    const verifiedGameId = entry.playthrough.libraryEntry.gameId || gameId

    await prisma.playthroughJournalEntry.delete({ where: { id: entryId } })
    await deleteLocalUpload(entry.imageUrl)

    revalidateGameSubpage(verifiedGameId, { playthroughId, userId: authResult.user.id })
    return { success: true }
  } catch (error) {
    console.error("[deletePlaythroughJournalEntry] Error:", error)
    return { success: false, error: "Non se puido eliminar a entrada." }
  }
}

export async function updatePlaythroughJournalEntry(
  entryId: string,
  playthroughId: string,
  data: { title?: string | null; content: string; isReview?: boolean }
) {
  try {
    const authResult = await requireActionUser()
    if (!authResult.ok) return { success: false, error: authResult.error }

    const entry = await prisma.playthroughJournalEntry.findUnique({
      where: { id: entryId },
      select: {
        id: true,
        playthroughId: true,
        playthrough: { select: { libraryEntry: { select: { userId: true, gameId: true } } } },
      },
    })

    if (!entry || entry.playthroughId !== playthroughId) {
      return { success: false, error: "Entrada non atopada." }
    }
    if (entry.playthrough.libraryEntry.userId !== authResult.user.id) {
      return { success: false, error: FORBIDDEN_JOURNAL_ERROR }
    }

    const content = normalizeTextInput(data.content, 40_000) ?? ""
    const title = normalizeTextInput(data.title, 140)

    const updated = await prisma.playthroughJournalEntry.update({
      where: { id: entryId },
      data: {
        content,
        title,
        ...(data.isReview !== undefined ? { isReview: data.isReview } : {}),
      },
      select: { id: true, title: true, content: true, isReview: true, imageUrl: true, createdAt: true },
    })

    revalidateGameSubpage(entry.playthrough.libraryEntry.gameId, { playthroughId, userId: authResult.user.id })
    return { success: true, data: { ...updated, createdAt: updated.createdAt.toISOString() } }
  } catch (error) {
    console.error("[updatePlaythroughJournalEntry] Error:", error)
    return { success: false, error: "Non se puido actualizar a entrada." }
  }
}

export async function uploadPlaythroughInlineImage(playthroughId: string, formData: FormData) {
  let uploadedUrl: string | null = null
  try {
    const authResult = await requireActionUser()
    if (!authResult.ok) return { success: false, error: authResult.error }

    const playthrough = await prisma.playthrough.findUnique({
      where: { id: playthroughId },
      select: { id: true, libraryEntry: { select: { userId: true } } },
    })
    if (!playthrough || playthrough.libraryEntry.userId !== authResult.user.id) {
      return { success: false, error: FORBIDDEN_JOURNAL_ERROR }
    }

    const file = formData.get("file") as File | null
    if (!file || file.size === 0) {
      return { success: false, error: "Non se atopou ningún arquivo." }
    }

    const limitResult = await rateLimit(`upload:${authResult.user.id}`, 20, 60_000)
    if (!limitResult.allowed) {
      return { success: false, error: rateLimitError(limitResult.retryAfterSeconds).error }
    }

    uploadedUrl = await uploadImage(file)
    return { success: true, url: uploadedUrl }
  } catch (error) {
    console.error("[uploadPlaythroughInlineImage] Error:", error)
    await deleteLocalUpload(uploadedUrl)
    return { success: false, error: "Erro ao subir a imaxe." }
  }
}
