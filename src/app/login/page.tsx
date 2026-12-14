"use client"

import { Suspense, useActionState, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { Gamepad2, User, Lock, AlertCircle, Eye, EyeOff, Info } from "lucide-react"
import { authenticate, type LoginActionResult } from "../actions/login"
import { GlassPanel } from "@/components/ui/GlassPanel"
import { Button } from "@/components/ui/Button"
import { Input } from "@/components/ui/Input"
import { useLanguage } from "@/contexts/LanguageContext"

function SessionExpiredNotice() {
  const searchParams = useSearchParams()
  const { t } = useLanguage()
  if (searchParams.get("session") !== "expired") return null
  return (
    <div
      role="status"
      className="p-3 bg-amber-500/10 text-amber-200 border border-amber-500/30 rounded-xl text-xs flex items-center gap-2"
    >
      <Info className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
      <span>{t("session_expired_notice")}</span>
    </div>
  )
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
  const [showPassword, setShowPassword] = useState(false)
  const errorMessage = resolveLoginError(state, t)

  return (
    <div className="flex flex-1 items-center justify-center p-4">
      <GlassPanel variant="elevated" className="w-full max-w-md p-8 flex flex-col gap-6">
        <div className="text-center flex flex-col items-center">
          <div className="inline-flex items-center gap-2.5 mb-4">
            <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-purple-800 border border-purple-400/40 flex items-center justify-center shadow-[0_0_20px_rgba(168,85,247,0.45)]">
              <Gamepad2 className="w-5 h-5 text-white" aria-hidden="true" />
            </span>
            <span className="font-pixel text-4xl text-white tracking-widest drop-shadow-[0_0_16px_rgba(168,85,247,0.6)]">
              DEX
            </span>
          </div>
          <h1 className="text-xl font-display font-semibold text-white">{t("login")}</h1>
          <p className="text-xs text-zinc-400 mt-1">{t("login_subtitle")}</p>
        </div>

        <Suspense fallback={null}>
          <SessionExpiredNotice />
        </Suspense>

        {errorMessage && (
          <div
            role="alert"
            className="p-3 bg-rose-500/10 text-rose-200 border border-rose-500/30 rounded-xl text-xs flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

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

          <Input
            id="login-password"
            label={t("password_label")}
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
            placeholder="••••••••"
            disabled={isPending}
            icon={<Lock className="w-4 h-4" aria-hidden="true" />}
            endAdornment={
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? t("account_hide_password") : t("account_show_password")}
                aria-pressed={showPassword}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.08] transition-colors cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Eye className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            }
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
