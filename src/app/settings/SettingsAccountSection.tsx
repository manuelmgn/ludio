"use client"

import { useEffect, useRef, useState, useTransition } from "react"
import { User, KeyRound, Eye, EyeOff, Check, Mail } from "lucide-react"
import { useLanguage } from "@/contexts/LanguageContext"
import { GlassPanel } from "@/components/ui/GlassPanel"
import { Input } from "@/components/ui/Input"
import { Button } from "@/components/ui/Button"
import {
  getCurrentAccount,
  updatePassword,
  updateUsername,
  type AccountErrorCode,
} from "@/lib/actions/account"
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from "@/lib/validation"

const ERROR_CODE_KEYS: Record<AccountErrorCode, string> = {
  UNAUTHENTICATED: "account_err_unauthenticated",
  RATE_LIMITED: "account_err_rate_limited",
  USERNAME_INVALID: "account_err_username_invalid",
  USERNAME_UNCHANGED: "account_err_username_unchanged",
  USERNAME_TAKEN: "account_err_username_taken",
  PASSWORD_REQUIRED: "account_err_password_required",
  PASSWORD_TOO_SHORT: "account_err_password_short",
  PASSWORD_TOO_LONG: "account_err_password_long",
  PASSWORD_MISMATCH: "account_err_password_mismatch",
  PASSWORD_SAME: "account_err_password_same",
  CURRENT_PASSWORD_INVALID: "account_err_current_password",
  UNKNOWN: "account_err_unknown",
}

function PasswordField({
  id,
  label,
  value,
  onChange,
  autoComplete,
  disabled,
  minLength,
  maxLength,
  showLabel,
  hideLabel,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  autoComplete: string
  disabled: boolean
  minLength?: number
  maxLength?: number
  showLabel: string
  hideLabel: string
}) {
  const [visible, setVisible] = useState(false)

  return (
    <Input
      id={id}
      type={visible ? "text" : "password"}
      label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      autoComplete={autoComplete}
      disabled={disabled}
      minLength={minLength}
      maxLength={maxLength}
      required
      endAdornment={
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          disabled={disabled}
          aria-label={visible ? hideLabel : showLabel}
          aria-pressed={visible}
          className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.08] transition-colors cursor-pointer disabled:opacity-40"
        >
          {visible ? (
            <EyeOff className="w-4 h-4" aria-hidden="true" />
          ) : (
            <Eye className="w-4 h-4" aria-hidden="true" />
          )}
        </button>
      }
    />
  )
}

export interface SettingsAccountSectionProps {
  initialUsername?: string
  initialEmail?: string
}

export function SettingsAccountSection({
  initialUsername,
  initialEmail,
}: SettingsAccountSectionProps = {}) {
  const { t } = useLanguage()

  const hasInitialAccount = initialUsername !== undefined
  const [currentUsername, setCurrentUsername] = useState(initialUsername ?? "")
  const [email, setEmail] = useState(initialEmail ?? "")
  const [usernameInput, setUsernameInput] = useState(initialUsername ?? "")
  const [isLoadingAccount, setIsLoadingAccount] = useState(!hasInitialAccount)
  const [isUsernamePending, startUsernameTransition] = useTransition()
  const [usernameFeedback, setUsernameFeedback] = useState<{
    type: "success" | "error"
    text: string
  } | null>(null)

  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [isPasswordPending, startPasswordTransition] = useTransition()
  const [passwordFeedback, setPasswordFeedback] = useState<{
    type: "success" | "error"
    text: string
  } | null>(null)
  const usernameTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const passwordTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (usernameTimerRef.current) clearTimeout(usernameTimerRef.current)
      if (passwordTimerRef.current) clearTimeout(passwordTimerRef.current)
    }
  }, [])

  useEffect(() => {
    if (hasInitialAccount) return
    let isMounted = true
    getCurrentAccount().then((res) => {
      if (!isMounted) return
      if (res.success && res.data) {
        setCurrentUsername(res.data.username)
        setUsernameInput(res.data.username)
        setEmail(res.data.email)
      }
      setIsLoadingAccount(false)
    })
    return () => {
      isMounted = false
    }
  }, [hasInitialAccount])

  const resolveError = (errorCode?: AccountErrorCode, fallback?: string) => {
    if (errorCode && ERROR_CODE_KEYS[errorCode]) {
      return t(ERROR_CODE_KEYS[errorCode])
    }
    return fallback || t("account_err_unknown")
  }

  const handleUsernameSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = usernameInput.trim()
    if (!trimmed) return

    if (usernameTimerRef.current) clearTimeout(usernameTimerRef.current)
    setUsernameFeedback(null)
    startUsernameTransition(async () => {
      const result = await updateUsername(trimmed)
      if (result.success && result.data) {
        setCurrentUsername(result.data.username)
        setUsernameInput(result.data.username)
        setUsernameFeedback({ type: "success", text: t("account_username_updated") })
        usernameTimerRef.current = setTimeout(() => setUsernameFeedback(null), 4000)
      } else {
        setUsernameFeedback({
          type: "error",
          text: resolveError(result.errorCode, result.error),
        })
      }
    })
  }

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (passwordTimerRef.current) clearTimeout(passwordTimerRef.current)
    setPasswordFeedback(null)

    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordFeedback({ type: "error", text: t("account_err_password_required") })
      return
    }
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setPasswordFeedback({ type: "error", text: t("account_err_password_short") })
      return
    }
    if (newPassword.length > MAX_PASSWORD_LENGTH) {
      setPasswordFeedback({ type: "error", text: t("account_err_password_long") })
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordFeedback({ type: "error", text: t("account_err_password_mismatch") })
      return
    }
    if (currentPassword === newPassword) {
      setPasswordFeedback({ type: "error", text: t("account_err_password_same") })
      return
    }

    startPasswordTransition(async () => {
      const result = await updatePassword({
        currentPassword,
        newPassword,
        confirmPassword,
      })

      if (result.success) {
        setCurrentPassword("")
        setNewPassword("")
        setConfirmPassword("")
        setPasswordFeedback({ type: "success", text: t("account_password_updated") })
        passwordTimerRef.current = setTimeout(() => setPasswordFeedback(null), 4000)
      } else {
        setPasswordFeedback({
          type: "error",
          text: resolveError(result.errorCode, result.error),
        })
      }
    })
  }

  const trimmedUsername = usernameInput.trim()
  const isUsernameDirty = trimmedUsername.length > 0 && trimmedUsername !== currentUsername
  const isPasswordFormFilled =
    currentPassword.length > 0 && newPassword.length > 0 && confirmPassword.length > 0

  return (
    <>
      {/* Account: Change Username */}
      <GlassPanel>
        <div className="flex items-center gap-2.5 mb-1.5">
          <User className="w-5 h-5 text-primary-hover" aria-hidden="true" />
          <h2 className="text-lg font-display font-semibold text-white">
            {t("account_username_title")}
          </h2>
        </div>
        <p className="text-xs text-zinc-400 mb-4 font-sans leading-relaxed">
          {t("account_username_desc")}
        </p>

        {email && (
          <div className="flex items-center gap-2 rounded-xl bg-white/[0.03] border border-white/[0.08] px-3.5 py-2.5 mb-4 text-xs text-zinc-300 font-sans">
            <Mail className="w-3.5 h-3.5 text-zinc-500 shrink-0" aria-hidden="true" />
            <span className="text-zinc-500 font-mono text-[11px] uppercase tracking-wider shrink-0">
              {t("account_email_readonly")}:
            </span>
            <span className="truncate text-zinc-200">{email}</span>
          </div>
        )}

        <form onSubmit={handleUsernameSubmit} className="flex flex-col gap-3">
          <Input
            id="settings-username"
            label={t("account_username_new_label")}
            value={usernameInput}
            onChange={(e) => setUsernameInput(e.target.value)}
            autoComplete="username"
            minLength={3}
            maxLength={20}
            pattern="[a-zA-Z0-9_-]{3,20}"
            disabled={isLoadingAccount || isUsernamePending}
            placeholder={isLoadingAccount ? "..." : t("username_label")}
            required
          />
          <p className="text-[11px] text-zinc-500 font-sans leading-relaxed -mt-1">
            {t("account_username_hint")}
          </p>

          {usernameFeedback && (
            <p
              role={usernameFeedback.type === "error" ? "alert" : "status"}
              className={`text-xs font-mono ${
                usernameFeedback.type === "success" ? "text-emerald-400" : "text-rose-400"
              }`}
            >
              {usernameFeedback.text}
            </p>
          )}

          <div className="pt-1">
            <Button
              type="submit"
              disabled={isLoadingAccount || isUsernamePending || !isUsernameDirty}
            >
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>{isUsernamePending ? t("saving") : t("account_username_save_btn")}</span>
            </Button>
          </div>
        </form>
      </GlassPanel>

      {/* Security: Change Password */}
      <GlassPanel>
        <div className="flex items-center gap-2.5 mb-1.5">
          <KeyRound className="w-5 h-5 text-primary-hover" aria-hidden="true" />
          <h2 className="text-lg font-display font-semibold text-white">
            {t("account_password_title")}
          </h2>
        </div>
        <p className="text-xs text-zinc-400 mb-4 font-sans leading-relaxed">
          {t("account_password_desc")}
        </p>

        <form onSubmit={handlePasswordSubmit} className="flex flex-col gap-3">
          <PasswordField
            id="settings-current-password"
            label={t("account_current_password_label")}
            value={currentPassword}
            onChange={setCurrentPassword}
            autoComplete="current-password"
            disabled={isPasswordPending}
            showLabel={t("account_show_password")}
            hideLabel={t("account_hide_password")}
          />

          <PasswordField
            id="settings-new-password"
            label={t("account_new_password_label")}
            value={newPassword}
            onChange={setNewPassword}
            autoComplete="new-password"
            disabled={isPasswordPending}
            minLength={MIN_PASSWORD_LENGTH}
            maxLength={MAX_PASSWORD_LENGTH}
            showLabel={t("account_show_password")}
            hideLabel={t("account_hide_password")}
          />

          <PasswordField
            id="settings-confirm-password"
            label={t("account_confirm_password_label")}
            value={confirmPassword}
            onChange={setConfirmPassword}
            autoComplete="new-password"
            disabled={isPasswordPending}
            minLength={MIN_PASSWORD_LENGTH}
            maxLength={MAX_PASSWORD_LENGTH}
            showLabel={t("account_show_password")}
            hideLabel={t("account_hide_password")}
          />

          <p className="text-[11px] text-zinc-500 font-sans leading-relaxed -mt-1">
            {t("account_password_hint")}
          </p>

          {passwordFeedback && (
            <p
              role={passwordFeedback.type === "error" ? "alert" : "status"}
              className={`text-xs font-mono ${
                passwordFeedback.type === "success" ? "text-emerald-400" : "text-rose-400"
              }`}
            >
              {passwordFeedback.text}
            </p>
          )}

          <div className="pt-1">
            <Button type="submit" disabled={isPasswordPending || !isPasswordFormFilled}>
              <KeyRound className="w-4 h-4" aria-hidden="true" />
              <span>{isPasswordPending ? t("saving") : t("account_password_save_btn")}</span>
            </Button>
          </div>
        </form>
      </GlassPanel>
    </>
  )
}
