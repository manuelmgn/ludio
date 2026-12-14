"use server"

import { rateLimitError } from "@/lib/action-helpers"
import { isPrismaUniqueConstraintError, prisma } from "@/lib/prisma"
import { rateLimit } from "@/lib/rate-limit"
import {
  isValidEmail,
  isValidUsername,
  MIN_PASSWORD_LENGTH,
  MAX_PASSWORD_LENGTH,
} from "@/lib/validation"
import bcrypt from "bcryptjs"
import { redirect } from "next/navigation"

export type RegisterErrorCode =
  | "FIELDS_REQUIRED"
  | "EMAIL_INVALID"
  | "USERNAME_INVALID"
  | "PASSWORD_TOO_SHORT"
  | "PASSWORD_TOO_LONG"
  | "RATE_LIMITED"
  | "ACCOUNT_TAKEN"
  | "UNKNOWN"

export interface RegisterActionResult {
  error?: string
  errorCode?: RegisterErrorCode
  retryAfterSeconds?: number
}

export async function registerUser(
  prevState: unknown,
  formData: FormData
): Promise<RegisterActionResult> {
  const email = (formData.get("email") as string | null)?.trim().toLowerCase() ?? ""
  const username = (formData.get("username") as string | null)?.trim() ?? ""
  const password = (formData.get("password") as string | null) ?? ""

  if (!email || !username || !password) {
    return {
      errorCode: "FIELDS_REQUIRED",
      error: "Todos os campos son obrigatorios.",
    }
  }

  if (!isValidEmail(email)) {
    return {
      errorCode: "EMAIL_INVALID",
      error: "Introduce un correo electrónico válido.",
    }
  }

  if (!isValidUsername(username)) {
    return {
      errorCode: "USERNAME_INVALID",
      error: "O nome de usuario debe ter entre 3 e 20 caracteres (letras, números, _ e -).",
    }
  }

  if (password.length < MIN_PASSWORD_LENGTH) {
    return {
      errorCode: "PASSWORD_TOO_SHORT",
      error: `O contrasinal debe ter polo menos ${MIN_PASSWORD_LENGTH} caracteres.`,
    }
  }

  if (password.length > MAX_PASSWORD_LENGTH) {
    return {
      errorCode: "PASSWORD_TOO_LONG",
      error: `O contrasinal non pode superar ${MAX_PASSWORD_LENGTH} caracteres.`,
    }
  }

  const limitResult = await rateLimit("register", 5, 60_000)
  if (!limitResult.allowed) {
    return rateLimitError(limitResult.retryAfterSeconds)
  }

  const existingUser = await prisma.user.findFirst({
    where: {
      OR: [
        { email: { equals: email, mode: "insensitive" } },
        { username: { equals: username, mode: "insensitive" } },
      ],
    },
    select: { id: true },
  })

  if (existingUser) {
    return {
      errorCode: "ACCOUNT_TAKEN",
      error: "O correo electrónico ou o nome de usuario xa están en uso.",
    }
  }

  const passwordHash = await bcrypt.hash(password, 10)

  try {
    await prisma.user.create({
      data: {
        email,
        username,
        passwordHash,
      },
    })
  } catch (error) {
    if (isPrismaUniqueConstraintError(error)) {
      return {
        errorCode: "ACCOUNT_TAKEN",
        error: "O correo electrónico ou o nome de usuario xa están en uso.",
      }
    }
    console.error("[register] create error:", error)
    return {
      errorCode: "UNKNOWN",
      error: "Ocorreu un erro ao crear a conta.",
    }
  }

  redirect("/login")
}
