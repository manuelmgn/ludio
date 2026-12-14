"use client"

import { useActionState, useState } from "react"
import Link from "next/link"
import { Gamepad2, Mail, User, Lock, AlertCircle, Eye, EyeOff } from "lucide-react"
import { registerUser, type RegisterActionResult } from "../actions/register"
import { GlassPanel } from "@/components/ui/GlassPanel"
import { Button } from "@/components/ui/Button"
import { Input } from "@/components/ui/Input"
import { useLanguage } from "@/contexts/LanguageContext"

function resolveRegisterError(
  state: RegisterActionResult | null | undefined,
  t: (k: string) => string
) {
  if (!state) return null
  switch (state.errorCode) {
    case "FIELDS_REQUIRED":
      return t("auth_err_fields_required")
    case "EMAIL_INVALID":
      return t("auth_err_email_invalid")
    case "USERNAME_INVALID":
      return t("account_err_username_invalid")
    case "PASSWORD_TOO_SHORT":
      return t("account_err_password_short")
    case "PASSWORD_TOO_LONG":
      return t("account_err_password_long")
    case "ACCOUNT_TAKEN":
      return t("auth_err_account_taken")
    case "RATE_LIMITED":
      return state.retryAfterSeconds
        ? `${t("auth_err_rate_limited")} (${state.retryAfterSeconds}s)`
        : t("auth_err_rate_limited")
    default:
      return state.error ?? null
  }
}

export default function RegisterPage() {
  const { t } = useLanguage()
  const [state, formAction, isPending] = useActionState(registerUser, null)
  const [showPassword, setShowPassword] = useState(false)
  const errorMessage = resolveRegisterError(state, t)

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
          <h1 className="text-xl font-display font-semibold text-white">{t("register")}</h1>
          <p className="text-xs text-zinc-400 mt-1">{t("register_subtitle")}</p>
        </div>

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
            id="register-email"
            label={t("email_label")}
            name="email"
            type="email"
            autoComplete="email"
            maxLength={254}
            required
            placeholder="gamer@dex.app"
            disabled={isPending}
            icon={<Mail className="w-4 h-4" aria-hidden="true" />}
          />

          <div className="flex flex-col gap-1">
            <Input
              id="register-username"
              label={t("username_label")}
              name="username"
              type="text"
              autoComplete="username"
              minLength={3}
              maxLength={20}
              pattern="[a-zA-Z0-9_-]{3,20}"
              required
              placeholder="pixel_warrior"
              disabled={isPending}
              icon={<User className="w-4 h-4" aria-hidden="true" />}
            />
            <span className="text-[11px] text-zinc-400 font-sans px-0.5">
              {t("account_username_hint")}
            </span>
          </div>

          <div className="flex flex-col gap-1">
            <Input
              id="register-password"
              label={t("password_label")}
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={8}
              maxLength={72}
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
            <span className="text-[11px] text-zinc-400 font-sans px-0.5">
              {t("account_password_hint")}
            </span>
          </div>

          <Button type="submit" disabled={isPending} className="mt-2 w-full">
            {isPending ? t("register_pending") : t("register")}
          </Button>
        </form>

        <p className="text-center text-xs text-zinc-400 font-sans">
          {t("have_account")}{" "}
          <Link href="/login" className="text-primary-hover hover:underline font-medium">
            {t("login")}
          </Link>
        </p>
      </GlassPanel>
    </div>
  )
}
