"use server"

import { getAuthenticatedUser } from "@/lib/auth-user"
import { getServerI18n } from "@/lib/i18n-server"
import { prisma } from "@/lib/prisma"
import { deleteLocalUpload, uploadImage } from "@/lib/storage"
import { isPrivacyLevel, normalizeTextInput } from "@/lib/validation"
import type { PrivacyLevel } from "@generated/prisma/enums"
import { revalidatePath } from "next/cache"

function parsePrivacyLevel(raw: FormDataEntryValue | null): PrivacyLevel {
  return isPrivacyLevel(raw) ? raw : "PRIVATE"
}

export async function addJournalEntry(libraryEntryId: string, formData: FormData) {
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
      return { success: false, error: "Non tes permisos para editar este diario." }
    }

    const rawContent = formData.get("content") as string | null
    const image = formData.get("image") as File | null
    const privacyLevel = parsePrivacyLevel(formData.get("privacyLevel"))

    const content = normalizeTextInput(rawContent)

    if (!content && (!image || image.size === 0)) {
      return { success: false, error: "O diario non pode estar baleiro." }
    }

    if (image && image.size > 0) {
      uploadedUrl = await uploadImage(image)
    }

    const { locale } = await getServerI18n()
    const dateStr = new Date().toLocaleString(locale, {
      dateStyle: "medium",
      timeStyle: "short",
    })
    const newContentText = content
      ? `\n\n--- Entrada [${dateStr}] ---\n${content}`
      : ""

    await prisma.$transaction(async (tx) => {
      const existingEntry = await tx.journalEntry.findUnique({
        where: { libraryEntryId },
      })

      const updatedContent = ((existingEntry?.content ?? "") + newContentText).trim()

      const journalEntry = await tx.journalEntry.upsert({
        where: { libraryEntryId },
        update: {
          content: updatedContent,
        },
        create: {
          libraryEntryId,
          content: updatedContent,
        },
      })

      if (uploadedUrl) {
        await tx.journalImage.create({
          data: {
            journalEntryId: journalEntry.id,
            localUrl: uploadedUrl,
            privacyLevel,
          },
        })
      }
    })

    revalidatePath(`/games/${libraryEntry.gameId}/journal`)
    revalidatePath(`/games/${libraryEntry.gameId}`)

    return { success: true }
  } catch (error) {
    console.error("[addJournalEntry] Error:", error)
    // Remove the uploaded file if the DB write failed so it does not orphan on disk
    await deleteLocalUpload(uploadedUrl)
    return { success: false, error: "Erro ao gardar no diario." }
  }
}

export async function addPlaythroughJournalEntry(
  playthroughId: string,
  gameId: string,
  formData: FormData
) {
  let uploadedUrl: string | null = null
  try {
    const user = await getAuthenticatedUser()
    if (!user) {
      return { success: false, error: "Debes iniciar sesión." }
    }
    const playthrough = await prisma.playthrough.findUnique({
      where: { id: playthroughId },
      select: {
        id: true,
        libraryEntry: { select: { userId: true, gameId: true } },
      },
    })

    if (!playthrough || playthrough.libraryEntry.userId !== user.id) {
      return { success: false, error: "Non tes permisos para editar este diario." }
    }

    const verifiedGameId = playthrough.libraryEntry.gameId || gameId

    const content = normalizeTextInput(formData.get("content") as string | null) ?? ""
    const image = formData.get("image") as File | null
    const privacyLevel = parsePrivacyLevel(formData.get("privacyLevel"))

    if (!content && (!image || image.size === 0)) {
      return { success: false, error: "A entrada non pode estar baleira." }
    }

    if (image && image.size > 0) {
      uploadedUrl = await uploadImage(image)
    }

    await prisma.playthroughJournalEntry.create({
      data: {
        playthroughId,
        content,
        imageUrl: uploadedUrl,
        privacyLevel,
      },
    })

    revalidatePath(`/games/${verifiedGameId}`)
    revalidatePath(`/games/${verifiedGameId}/playthroughs/${playthroughId}`)

    return { success: true }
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
    const user = await getAuthenticatedUser()
    if (!user) {
      return { success: false, error: "Debes iniciar sesión." }
    }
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

    if (entry.playthrough.libraryEntry.userId !== user.id) {
      return { success: false, error: "Non tes permisos para eliminar esta entrada." }
    }

    const verifiedGameId = entry.playthrough.libraryEntry.gameId || gameId

    await prisma.playthroughJournalEntry.delete({
      where: { id: entryId },
    })
    await deleteLocalUpload(entry.imageUrl)

    revalidatePath(`/games/${verifiedGameId}`)
    revalidatePath(`/games/${verifiedGameId}/playthroughs/${playthroughId}`)

    return { success: true }
  } catch (error) {
    console.error("[deletePlaythroughJournalEntry] Error:", error)
    return { success: false, error: "Non se puido eliminar a entrada." }
  }
}
