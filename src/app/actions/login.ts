"use server"

import { signIn } from "@/auth"
import { rateLimitError } from "@/lib/action-helpers"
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
    return rateLimitError(limitResult.retryAfterSeconds)
  }

  const username = (formData.get("username") as string | null)?.trim() ?? ""
  const password = (formData.get("password") as string | null) ?? ""

  if (username) {
    const userLimit = await rateLimit(
      `login-user:${username.slice(0, 64).toLowerCase()}`,
      10,
      60_000
    )
    if (!userLimit.allowed) {
      return rateLimitError(userLimit.retryAfterSeconds)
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
