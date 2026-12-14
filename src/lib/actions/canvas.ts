"use server"

import { rateLimitError, requireActionUser, verifyOwnedLibraryEntry } from "@/lib/action-helpers"
import { prisma } from "@/lib/prisma"
import { rateLimit } from "@/lib/rate-limit"
import { revalidateGameSubpage } from "@/lib/revalidate"
import { deleteLocalUpload, uploadImage } from "@/lib/storage"
import { normalizeTextInput, parsePrivacyLevel } from "@/lib/validation"
import type { PrivacyLevel } from "@generated/prisma/enums"

const FORBIDDEN_CANVAS_ERROR = "Non tes permisos para editar este canvas."

export async function saveCanvasText(libraryEntryId: string, content: string) {
  try {
    const authResult = await requireActionUser()
    if (!authResult.ok) return { success: false, error: authResult.error }

    const ownership = await verifyOwnedLibraryEntry(
      libraryEntryId,
      authResult.user.id,
      FORBIDDEN_CANVAS_ERROR
    )
    if (!ownership.ok) return { success: false, error: ownership.error }

    const normalizedContent = normalizeTextInput(content) ?? ""

    const canvas = await prisma.gameCanvas.upsert({
      where: { libraryEntryId },
      update: { content: normalizedContent },
      create: {
        libraryEntryId,
        content: normalizedContent,
      },
    })

    revalidateGameSubpage(ownership.entry.gameId, "canvas")
    return { success: true, data: canvas }
  } catch (error) {
    console.error("Error saving canvas text:", error)
    return { success: false, error: "Erro ao gardar as notas." }
  }
}

export async function uploadAndSaveCanvasImage(
  libraryEntryId: string,
  formData: FormData,
  privacy: PrivacyLevel
) {
  let uploadedUrl: string | null = null
  try {
    const authResult = await requireActionUser()
    if (!authResult.ok) return { success: false, error: authResult.error }

    const ownership = await verifyOwnedLibraryEntry(
      libraryEntryId,
      authResult.user.id,
      FORBIDDEN_CANVAS_ERROR
    )
    if (!ownership.ok) return { success: false, error: ownership.error }

    const file = formData.get("file") as File | null
    if (!file || file.size === 0) {
      return { success: false, error: "Non se atopou ningún arquivo." }
    }

    const limitResult = await rateLimit(`upload:${authResult.user.id}`, 20, 60_000)
    if (!limitResult.allowed) {
      return { success: false, error: rateLimitError(limitResult.retryAfterSeconds).error }
    }

    uploadedUrl = await uploadImage(file)
    const safePrivacy = parsePrivacyLevel(privacy)

    const canvas = await prisma.gameCanvas.upsert({
      where: { libraryEntryId },
      update: {},
      create: { libraryEntryId },
    })

    const image = await prisma.canvasImage.create({
      data: {
        url: uploadedUrl,
        privacy: safePrivacy,
        canvasId: canvas.id,
      },
    })

    revalidateGameSubpage(ownership.entry.gameId, "canvas")
    return { success: true, data: image }
  } catch (error) {
    console.error("Error uploading canvas image:", error)
    await deleteLocalUpload(uploadedUrl)
    return { success: false, error: "Erro ao subir ou gardar a imaxe." }
  }
}

export async function deleteCanvasImage(imageId: string, libraryEntryId: string) {
  try {
    const authResult = await requireActionUser()
    if (!authResult.ok) return { success: false, error: authResult.error }

    const image = await prisma.canvasImage.findUnique({
      where: { id: imageId },
      select: {
        id: true,
        url: true,
        canvas: {
          select: {
            libraryEntry: {
              select: { id: true, userId: true, gameId: true },
            },
          },
        },
      },
    })

    if (!image || image.canvas.libraryEntry.id !== libraryEntryId) {
      return { success: false, error: "Imaxe non atopada." }
    }

    if (image.canvas.libraryEntry.userId !== authResult.user.id) {
      return { success: false, error: "Non tes permisos para eliminar esta imaxe." }
    }

    await prisma.canvasImage.delete({ where: { id: imageId } })
    await deleteLocalUpload(image.url)

    revalidateGameSubpage(image.canvas.libraryEntry.gameId, "canvas")
    return { success: true }
  } catch (error) {
    console.error("Error deleting canvas image:", error)
    return { success: false, error: "Erro ao eliminar a imaxe." }
  }
}
