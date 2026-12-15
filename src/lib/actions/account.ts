"use server"

import bcrypt from "bcryptjs"
import { revalidatePath } from "next/cache"
import { unstable_update } from "@/auth"
import { rateLimitError } from "@/lib/action-helpers"
import { getAuthenticatedUser } from "@/lib/auth-user"
import { isPrismaUniqueConstraintError, prisma } from "@/lib/prisma"
import { rateLimit } from "@/lib/rate-limit"
import { deleteLocalUpload, uploadImage } from "@/lib/storage"
import {
  isValidUsername,
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  normalizeTextInput,
} from "@/lib/validation"

export type AccountErrorCode =
  | "UNAUTHENTICATED"
  | "RATE_LIMITED"
  | "USERNAME_INVALID"
  | "USERNAME_UNCHANGED"
  | "USERNAME_TAKEN"
  | "PASSWORD_REQUIRED"
  | "PASSWORD_TOO_SHORT"
  | "PASSWORD_TOO_LONG"
  | "PASSWORD_MISMATCH"
  | "PASSWORD_SAME"
  | "CURRENT_PASSWORD_INVALID"
  | "UNKNOWN"

export interface AccountActionResult<T = undefined> {
  success: boolean
  data?: T
  error?: string
  errorCode?: AccountErrorCode
  retryAfterSeconds?: number
}

export interface CurrentAccountInfo {
  username: string
  email: string
}

export async function getCurrentAccount(): Promise<AccountActionResult<CurrentAccountInfo>> {
  try {
    const user = await getAuthenticatedUser()
    if (!user) {
      return {
        success: false,
        errorCode: "UNAUTHENTICATED",
        error: "Debes iniciar sesión.",
      }
    }

    return {
      success: true,
      data: {
        username: user.username,
        email: user.email,
      },
    }
  } catch (error) {
    console.error("[account] fetch error:", error)
    return {
      success: false,
      errorCode: "UNKNOWN",
      error: "Non se puido cargar a información da conta.",
    }
  }
}

export async function updateUsername(
  newUsername: string
): Promise<AccountActionResult<{ username: string }>> {
  const trimmed = typeof newUsername === "string" ? newUsername.trim() : ""

  if (!isValidUsername(trimmed)) {
    return {
      success: false,
      errorCode: "USERNAME_INVALID",
      error: "O nome de usuario debe ter entre 3 e 20 caracteres (letras, números, _ e -).",
    }
  }

  try {
    const user = await getAuthenticatedUser()
    if (!user) {
      return {
        success: false,
        errorCode: "UNAUTHENTICATED",
        error: "Debes iniciar sesión.",
      }
    }

    if (trimmed === user.username) {
      return {
        success: false,
        errorCode: "USERNAME_UNCHANGED",
        error: "O novo nome de usuario é igual ao actual.",
      }
    }

    const limitResult = await rateLimit(`update-username:${user.id}`, 10, 60_000)
    if (!limitResult.allowed) {
      return { success: false, ...rateLimitError(limitResult.retryAfterSeconds) }
    }

    const existing = await prisma.user.findFirst({
      where: {
        id: { not: user.id },
        username: {
          equals: trimmed,
          mode: "insensitive",
        },
      },
      select: { id: true },
    })

    if (existing) {
      return {
        success: false,
        errorCode: "USERNAME_TAKEN",
        error: "Este nome de usuario xa está en uso.",
      }
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { username: trimmed },
      select: { username: true },
    })

    try {
      await unstable_update({ user: { name: updated.username } })
    } catch {
      // Session JWT will also stay valid by user id; ignore cookie update errors
    }

    revalidatePath("/settings")
    revalidatePath("/dashboard")
    revalidatePath("/")

    return {
      success: true,
      data: { username: updated.username },
    }
  } catch (error) {
    // Handle concurrent unique constraint violation (Prisma P2002)
    if (isPrismaUniqueConstraintError(error)) {
      return {
        success: false,
        errorCode: "USERNAME_TAKEN",
        error: "Este nome de usuario xa está en uso.",
      }
    }

    console.error("[account] updateUsername error:", error)
    return {
      success: false,
      errorCode: "UNKNOWN",
      error: "Ocorreu un erro ao actualizar o nome de usuario.",
    }
  }
}

export interface UpdatePasswordInput {
  currentPassword: string
  newPassword: string
  confirmPassword: string
}

export async function updatePassword(
  input: UpdatePasswordInput
): Promise<AccountActionResult> {
  const currentPassword = typeof input?.currentPassword === "string" ? input.currentPassword : ""
  const newPassword = typeof input?.newPassword === "string" ? input.newPassword : ""
  const confirmPassword = typeof input?.confirmPassword === "string" ? input.confirmPassword : ""

  if (!currentPassword || !newPassword || !confirmPassword) {
    return {
      success: false,
      errorCode: "PASSWORD_REQUIRED",
      error: "Todos os campos de contrasinal son obrigatorios.",
    }
  }

  if (newPassword.length < MIN_PASSWORD_LENGTH) {
    return {
      success: false,
      errorCode: "PASSWORD_TOO_SHORT",
      error: `O novo contrasinal debe ter polo menos ${MIN_PASSWORD_LENGTH} caracteres.`,
    }
  }

  if (newPassword.length > MAX_PASSWORD_LENGTH) {
    return {
      success: false,
      errorCode: "PASSWORD_TOO_LONG",
      error: `O novo contrasinal non pode superar ${MAX_PASSWORD_LENGTH} caracteres.`,
    }
  }

  if (newPassword !== confirmPassword) {
    return {
      success: false,
      errorCode: "PASSWORD_MISMATCH",
      error: "Os novos contrasinais non coinciden.",
    }
  }

  if (currentPassword === newPassword) {
    return {
      success: false,
      errorCode: "PASSWORD_SAME",
      error: "O novo contrasinal debe ser diferente ao actual.",
    }
  }

  try {
    const user = await getAuthenticatedUser()
    if (!user) {
      return {
        success: false,
        errorCode: "UNAUTHENTICATED",
        error: "Debes iniciar sesión.",
      }
    }

    const limitResult = await rateLimit(`update-password:${user.id}`, 5, 60_000)
    if (!limitResult.allowed) {
      return { success: false, ...rateLimitError(limitResult.retryAfterSeconds) }
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: { passwordHash: true },
    })
    if (!dbUser?.passwordHash) {
      return {
        success: false,
        errorCode: "UNAUTHENTICATED",
        error: "Debes iniciar sesión.",
      }
    }

    const isCurrentValid = await bcrypt.compare(currentPassword, dbUser.passwordHash)
    if (!isCurrentValid) {
      return {
        success: false,
        errorCode: "CURRENT_PASSWORD_INVALID",
        error: "O contrasinal actual non é correcto.",
      }
    }

    const passwordHash = await bcrypt.hash(newPassword, 10)
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash },
    })

    return { success: true }
  } catch (error) {
    console.error("[account] updatePassword error:", error)
    return {
      success: false,
      errorCode: "UNKNOWN",
      error: "Ocorreu un erro ao actualizar o contrasinal.",
    }
  }
}

export async function updateProfile(
  displayName: string
): Promise<AccountActionResult<{ displayName: string | null }>> {
  try {
    const user = await getAuthenticatedUser()
    if (!user) {
      return { success: false, errorCode: "UNAUTHENTICATED", error: "Debes iniciar sesión." }
    }

    const normalized = normalizeTextInput(displayName, 50)
    await prisma.user.update({
      where: { id: user.id },
      data: { displayName: normalized },
    })

    revalidatePath("/")
    revalidatePath("/settings")
    return { success: true, data: { displayName: normalized } }
  } catch (error) {
    console.error("[account] updateProfile error:", error)
    return { success: false, errorCode: "UNKNOWN", error: "Non se puido actualizar o perfil." }
  }
}

export async function uploadAvatar(
  formData: FormData
): Promise<AccountActionResult<{ avatarUrl: string }>> {
  let uploadedUrl: string | null = null
  try {
    const user = await getAuthenticatedUser()
    if (!user) {
      return { success: false, errorCode: "UNAUTHENTICATED", error: "Debes iniciar sesión." }
    }

    const limitResult = await rateLimit(`avatar:${user.id}`, 10, 60_000)
    if (!limitResult.allowed) {
      return { success: false, ...rateLimitError(limitResult.retryAfterSeconds) }
    }

    const file = formData.get("file") as File | null
    if (!file || file.size === 0) {
      return { success: false, errorCode: "UNKNOWN", error: "Non se atopou ningunha imaxe." }
    }

    uploadedUrl = await uploadImage(file)
    await prisma.user.update({
      where: { id: user.id },
      data: { avatarUrl: uploadedUrl },
    })
    if (user.avatarUrl) {
      await deleteLocalUpload(user.avatarUrl)
    }

    revalidatePath("/")
    revalidatePath("/settings")
    return { success: true, data: { avatarUrl: uploadedUrl } }
  } catch (error) {
    console.error("[account] uploadAvatar error:", error)
    await deleteLocalUpload(uploadedUrl)
    return { success: false, errorCode: "UNKNOWN", error: "Non se puido subir o avatar." }
  }
}

export async function removeAvatar(): Promise<AccountActionResult> {
  try {
    const user = await getAuthenticatedUser()
    if (!user) {
      return { success: false, errorCode: "UNAUTHENTICATED", error: "Debes iniciar sesión." }
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { avatarUrl: null },
    })
    if (user.avatarUrl) {
      await deleteLocalUpload(user.avatarUrl)
    }

    revalidatePath("/")
    revalidatePath("/settings")
    return { success: true }
  } catch (error) {
    console.error("[account] removeAvatar error:", error)
    return { success: false, errorCode: "UNKNOWN", error: "Non se puido eliminar o avatar." }
  }
}
