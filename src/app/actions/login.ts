"use server"

import { signIn } from "@/auth"
import { rateLimit } from "@/lib/rate-limit"
import { AuthError } from "next-auth"

export type LoginErrorCode = "RATE_LIMITED" | "INVALID_CREDENTIALS" | "UNKNOWN"

export interface LoginActionResult {
  error?: string
  errorCode?: LoginErrorCode
  retryAfterSeconds?: number
}

export async function authenticate(
  prevState: unknown,
  formData: FormData
): Promise<LoginActionResult | undefined> {
  const limitResult = await rateLimit("login", 10, 60_000)
  if (!limitResult.allowed) {
    return {
      errorCode: "RATE_LIMITED",
      retryAfterSeconds: limitResult.retryAfterSeconds,
      error: `Demasiados intentos. Téntao de novo en ${limitResult.retryAfterSeconds}s.`,
    }
  }

  const username = (formData.get("username") as string | null)?.trim() ?? ""
  const password = (formData.get("password") as string | null) ?? ""

  if (username) {
    const userLimit = await rateLimit(`login-user:${username.toLowerCase()}`, 10, 60_000)
    if (!userLimit.allowed) {
      return {
        errorCode: "RATE_LIMITED",
        retryAfterSeconds: userLimit.retryAfterSeconds,
        error: `Demasiados intentos. Téntao de novo en ${userLimit.retryAfterSeconds}s.`,
      }
    }
  }

  try {
    await signIn("credentials", {
      username,
      password,
      redirectTo: "/dashboard",
    })
  } catch (error) {
    if (error instanceof AuthError) {
      switch (error.type) {
        case "CredentialsSignin":
          return {
            errorCode: "INVALID_CREDENTIALS",
            error: "Credenciais incorrectas.",
          }
        default:
          return {
            errorCode: "UNKNOWN",
            error: "Houbo un erro ao iniciar sesión.",
          }
      }
    }
    throw error
  }
}
