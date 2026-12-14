"use client"

import { Suspense, useActionState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { User, Lock } from "lucide-react"
import { authenticate, type LoginActionResult } from "../actions/login"
import { GlassPanel } from "@/components/ui/GlassPanel"
import { Button } from "@/components/ui/Button"
import { Input } from "@/components/ui/Input"
import { PasswordInput } from "@/components/ui/PasswordInput"
import { BrandLogo } from "@/components/ui/BrandLogo"
import { AlertBanner } from "@/components/ui/AlertBanner"
import { useLanguage } from "@/contexts/LanguageContext"

function SessionExpiredNotice() {
  const searchParams = useSearchParams()
  const { t } = useLanguage()
  if (searchParams.get("session") !== "expired") return null
  return <AlertBanner tone="warning">{t("session_expired_notice")}</AlertBanner>
}

function resolveLoginError(state: LoginActionResult | null | undefined, t: (k: string) => string) {
  if (!state) return null
  switch (state.errorCode) {
    case "INVALID_CREDENTIALS":
      return t("auth_err_invalid_credentials")
    case "RATE_LIMITED":
      return state.retryAfterSeconds
        ? `${t("auth_err_rate_limited")} (${state.retryAfterSeconds}s)`
        : t("auth_err_rate_limited")
    case "UNKNOWN":
      return t("auth_err_login_unknown")
    default:
      return state.error ?? null
  }
}

export default function LoginPage() {
  const { t } = useLanguage()
  const [state, formAction, isPending] = useActionState(authenticate, null)
  const errorMessage = resolveLoginError(state, t)

  return (
    <div className="flex flex-1 items-center justify-center p-4">
      <GlassPanel variant="elevated" className="w-full max-w-md p-8 flex flex-col gap-6">
        <div className="text-center flex flex-col items-center">
          <BrandLogo size="lg" className="mb-4" />
          <h1 className="text-xl font-display font-semibold text-white">{t("login")}</h1>
          <p className="text-xs text-zinc-400 mt-1">{t("login_subtitle")}</p>
        </div>

        <Suspense fallback={null}>
          <SessionExpiredNotice />
        </Suspense>

        {errorMessage && <AlertBanner tone="error">{errorMessage}</AlertBanner>}

        <form action={formAction} className="flex flex-col gap-4">
          <Input
            id="login-username"
            label={t("username_label")}
            name="username"
            type="text"
            autoComplete="username"
            required
            placeholder="pixel_warrior"
            disabled={isPending}
            icon={<User className="w-4 h-4" aria-hidden="true" />}
          />

          <PasswordInput
            id="login-password"
            label={t("password_label")}
            name="password"
            autoComplete="current-password"
            required
            placeholder="••••••••"
            disabled={isPending}
            icon={<Lock className="w-4 h-4" aria-hidden="true" />}
          />

          <Button type="submit" disabled={isPending} className="mt-2 w-full">
            {isPending ? t("login_pending") : t("login")}
          </Button>
        </form>

        <p className="text-center text-xs text-zinc-400 font-sans">
          {t("no_account")}{" "}
          <Link href="/register" className="text-primary-hover hover:underline font-medium">
            {t("register")}
          </Link>
        </p>
      </GlassPanel>
    </div>
  )
}
