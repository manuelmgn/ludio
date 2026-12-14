"use server"

import { getAuthenticatedUser } from "@/lib/auth-user"
import { prisma } from "@/lib/prisma"
import { deleteLocalUpload, uploadImage } from "@/lib/storage"
import { isPrivacyLevel, normalizeTextInput } from "@/lib/validation"
import type { PrivacyLevel } from "@generated/prisma/enums"
import { revalidatePath } from "next/cache"

export async function saveCanvasText(libraryEntryId: string, content: string) {
  try {
    const user = await getAuthenticatedUser()
    if (!user) {
      return { success: false, error: "Debes iniciar sesión." }
    }
    const libraryEntry = await prisma.libraryEntry.findUnique({
      where: { id: libraryEntryId },
      select: { userId: true, gameId: true },
    })

    if (!libraryEntry || libraryEntry.userId !== user.id) {
      return { success: false, error: "Non tes permisos para editar este canvas." }
    }

    const normalizedContent = normalizeTextInput(content) ?? ""

    const canvas = await prisma.gameCanvas.upsert({
      where: { libraryEntryId },
      update: { content: normalizedContent },
      create: {
        libraryEntryId,
        content: normalizedContent,
      },
    })

    revalidatePath(`/games/${libraryEntry.gameId}/canvas`)
    revalidatePath(`/games/${libraryEntry.gameId}`)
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
    const user = await getAuthenticatedUser()
    if (!user) {
      return { success: false, error: "Debes iniciar sesión." }
    }

    const libraryEntry = await prisma.libraryEntry.findUnique({
      where: { id: libraryEntryId },
      select: { userId: true, gameId: true },
    })

    if (!libraryEntry || libraryEntry.userId !== user.id) {
      return { success: false, error: "Non tes permisos para editar este canvas." }
    }

    const file = formData.get("file") as File | null
    if (!file || file.size === 0) {
      return { success: false, error: "Non se atopou ningún arquivo." }
    }

    uploadedUrl = await uploadImage(file)
    const safePrivacy = isPrivacyLevel(privacy) ? privacy : "PRIVATE"

    const canvas = await prisma.gameCanvas.upsert({
      where: { libraryEntryId },
      update: {},
      create: {
        libraryEntryId,
      },
    })

    const image = await prisma.canvasImage.create({
      data: {
        url: uploadedUrl,
        privacy: safePrivacy,
        canvasId: canvas.id,
      },
    })

    revalidatePath(`/games/${libraryEntry.gameId}/canvas`)
    revalidatePath(`/games/${libraryEntry.gameId}`)
    return { success: true, data: image }
  } catch (error) {
    console.error("Error uploading canvas image:", error)
    await deleteLocalUpload(uploadedUrl)
    return { success: false, error: "Erro ao subir ou gardar a imaxe." }
  }
}

export async function deleteCanvasImage(imageId: string, libraryEntryId: string) {
  try {
    const user = await getAuthenticatedUser()
    if (!user) {
      return { success: false, error: "Debes iniciar sesión." }
    }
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

    if (image.canvas.libraryEntry.userId !== user.id) {
      return { success: false, error: "Non tes permisos para eliminar esta imaxe." }
    }

    await prisma.canvasImage.delete({
      where: { id: imageId },
    })
    await deleteLocalUpload(image.url)

    revalidatePath(`/games/${image.canvas.libraryEntry.gameId}/canvas`)
    revalidatePath(`/games/${image.canvas.libraryEntry.gameId}`)
    return { success: true }
  } catch (error) {
    console.error("Error deleting canvas image:", error)
    return { success: false, error: "Erro ao eliminar a imaxe." }
  }
}
