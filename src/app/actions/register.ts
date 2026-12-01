"use server"

import { prisma } from "@/lib/prisma"
import { rateLimit } from "@/lib/rate-limit"
import bcrypt from "bcryptjs"
import { redirect } from "next/navigation"

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const USERNAME_REGEX = /^[a-zA-Z0-9_-]{3,20}$/
const MIN_PASSWORD_LENGTH = 8
const MAX_PASSWORD_LENGTH = 72 // bcrypt truncates beyond 72 bytes

export async function registerUser(prevState: unknown, formData: FormData) {
  const email = (formData.get("email") as string | null)?.trim().toLowerCase() ?? ""
  const username = (formData.get("username") as string | null)?.trim() ?? ""
  const password = (formData.get("password") as string | null) ?? ""

  if (!email || !username || !password) {
    return { error: "Todos los campos son obligatorios" }
  }

  if (!EMAIL_REGEX.test(email)) {
    return { error: "Introduce un email válido" }
  }

  if (!USERNAME_REGEX.test(username)) {
    return { error: "El nombre de usuario debe tener 3-20 caracteres (letras, números, _ y -)" }
  }

  if (password.length < MIN_PASSWORD_LENGTH) {
    return { error: `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres` }
  }

  if (password.length > MAX_PASSWORD_LENGTH) {
    return { error: `La contraseña no puede superar ${MAX_PASSWORD_LENGTH} caracteres` }
  }

  const limitResult = await rateLimit("register", 5, 60_000)
  if (!limitResult.allowed) {
    return { error: `Demasiados intentos. Inténtalo de nuevo en ${limitResult.retryAfterSeconds}s` }
  }

  const existingUser = await prisma.user.findFirst({
    where: {
      OR: [
        { email: { equals: email, mode: "insensitive" } },
        { username: { equals: username, mode: "insensitive" } },
      ],
    },
  })

  if (existingUser) {
    return { error: "El email o el nombre de usuario ya están en uso" }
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
  } catch {
    // Unique constraint can still trip on concurrent registrations
    return { error: "El email o el nombre de usuario ya están en uso" }
  }

  redirect("/login")
}
