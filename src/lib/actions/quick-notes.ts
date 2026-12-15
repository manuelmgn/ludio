"use server"

import { rateLimitError, requireActionUser, verifyOwnedLibraryEntry } from "@/lib/action-helpers"
import { prisma } from "@/lib/prisma"
import { rateLimit } from "@/lib/rate-limit"
import { revalidateLibraryGame } from "@/lib/revalidate"
import { deleteLocalUpload, uploadImage } from "@/lib/storage"
import { normalizeTextInput } from "@/lib/validation"

const FORBIDDEN_ERROR = "Non tes permisos para editar estas notas."

export async function saveQuickNotes(libraryEntryId: string, content: string) {
  try {
    const authResult = await requireActionUser()
    if (!authResult.ok) return { success: false, error: authResult.error }

    const ownership = await verifyOwnedLibraryEntry(
      libraryEntryId,
      authResult.user.id,
      FORBIDDEN_ERROR
    )
    if (!ownership.ok) return { success: false, error: ownership.error }

    const normalized = normalizeTextInput(content, 40_000)

    await prisma.libraryEntry.update({
      where: { id: libraryEntryId },
      data: { quickNotes: normalized },
    })

    revalidateLibraryGame(ownership.entry.gameId, { userId: authResult.user.id, includeHome: false })
    return { success: true }
  } catch (error) {
    console.error("[saveQuickNotes] Error:", error)
    return { success: false, error: "Erro ao gardar as notas." }
  }
}

export async function uploadQuickNoteImage(libraryEntryId: string, formData: FormData) {
  let uploadedUrl: string | null = null
  try {
    const authResult = await requireActionUser()
    if (!authResult.ok) return { success: false, error: authResult.error }

    const ownership = await verifyOwnedLibraryEntry(
      libraryEntryId,
      authResult.user.id,
      FORBIDDEN_ERROR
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
    return { success: true, url: uploadedUrl }
  } catch (error) {
    console.error("[uploadQuickNoteImage] Error:", error)
    await deleteLocalUpload(uploadedUrl)
    return { success: false, error: "Erro ao subir a imaxe." }
  }
}
