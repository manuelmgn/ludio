"use server"

import { signIn } from "@/auth"
import { rateLimit } from "@/lib/rate-limit"
import { AuthError } from "next-auth"

export async function authenticate(prevState: unknown, formData: FormData) {
  const limitResult = await rateLimit("login", 10, 60_000)
  if (!limitResult.allowed) {
    return { error: `Demasiados intentos. Inténtalo de nuevo en ${limitResult.retryAfterSeconds}s` }
  }

  try {
    await signIn("credentials", formData)
  } catch (error) {
    if (error instanceof AuthError) {
      switch (error.type) {
        case "CredentialsSignin":
          return { error: "Credenciales incorrectas." }
        default:
          return { error: "Hubo un error al iniciar sesión." }
      }
    }
    throw error
  }
}
