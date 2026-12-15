"use client"

import { useState, useTransition } from "react"
import { Check, KeyRound, Mail, User } from "lucide-react"
import { useLanguage } from "@/contexts/LanguageContext"
import { useTransientMessage } from "@/hooks/useTransientMessage"
import { Input } from "@/components/ui/Input"
import { PasswordInput } from "@/components/ui/PasswordInput"
import { Button } from "@/components/ui/Button"
import { AlertBanner } from "@/components/ui/AlertBanner"
import { InsetExpandableRow, InsetRow } from "@/components/ui/InsetList"
import {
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

export interface SettingsAccountSectionProps {
  initialUsername: string
  initialEmail: string
}

export function SettingsAccountSection({
  initialUsername,
  initialEmail,
}: SettingsAccountSectionProps) {
  const { t } = useLanguage()
  const [currentUsername, setCurrentUsername] = useState(initialUsername)
  const [usernameInput, setUsernameInput] = useState(initialUsername)
  const [isUsernamePending, startUsernameTransition] = useTransition()
  const [usernameFeedback, showUsernameFeedback, clearUsernameFeedback] =
    useTransientMessage<{ type: "success" | "error"; text: string }>(4000)

  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [isPasswordPending, startPasswordTransition] = useTransition()
  const [passwordFeedback, showPasswordFeedback, clearPasswordFeedback] =
    useTransientMessage<{ type: "success" | "error"; text: string }>(4000)

  const resolveError = (errorCode?: AccountErrorCode, fallback?: string) =>
    errorCode && ERROR_CODE_KEYS[errorCode]
      ? t(ERROR_CODE_KEYS[errorCode])
      : fallback || t("account_err_unknown")

  const handleUsernameSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = usernameInput.trim()
    if (!trimmed) return
    clearUsernameFeedback()
    startUsernameTransition(async () => {
      const result = await updateUsername(trimmed)
      if (result.success && result.data) {
        setCurrentUsername(result.data.username)
        setUsernameInput(result.data.username)
        showUsernameFeedback(
          { type: "success", text: t("account_username_updated") },
          { autoDismiss: true }
        )
      } else {
        showUsernameFeedback({
          type: "error",
          text: resolveError(result.errorCode, result.error),
        })
      }
    })
  }

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    clearPasswordFeedback()
    if (!currentPassword || !newPassword || !confirmPassword) {
      showPasswordFeedback({ type: "error", text: t("account_err_password_required") })
      return
    }
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      showPasswordFeedback({ type: "error", text: t("account_err_password_short") })
      return
    }
    if (newPassword.length > MAX_PASSWORD_LENGTH) {
      showPasswordFeedback({ type: "error", text: t("account_err_password_long") })
      return
    }
    if (newPassword !== confirmPassword) {
      showPasswordFeedback({ type: "error", text: t("account_err_password_mismatch") })
      return
    }
    if (currentPassword === newPassword) {
      showPasswordFeedback({ type: "error", text: t("account_err_password_same") })
      return
    }

    startPasswordTransition(async () => {
      const result = await updatePassword({ currentPassword, newPassword, confirmPassword })
      if (result.success) {
        setCurrentPassword("")
        setNewPassword("")
        setConfirmPassword("")
        showPasswordFeedback(
          { type: "success", text: t("account_password_updated") },
          { autoDismiss: true }
        )
      } else {
        showPasswordFeedback({
          type: "error",
          text: resolveError(result.errorCode, result.error),
        })
      }
    })
  }

  const trimmedUsername = usernameInput.trim()
  const isUsernameDirty = trimmedUsername.length > 0 && trimmedUsername !== currentUsername
  const isPasswordFilled =
    currentPassword.length > 0 && newPassword.length > 0 && confirmPassword.length > 0

  return (
    <>
      {initialEmail && (
        <InsetRow
          icon={<Mail className="w-4 h-4" aria-hidden="true" />}
          label={t("account_email_readonly")}
          value={<span className="truncate font-mono text-xs">{initialEmail}</span>}
        />
      )}

      <InsetExpandableRow
        icon={<User className="w-4 h-4" aria-hidden="true" />}
        title={t("account_username_title")}
        summary={`@${currentUsername}`}
      >
        <form onSubmit={handleUsernameSubmit} className="flex flex-col gap-3 pt-1">
          <Input
            id="settings-username"
            label={t("account_username_new_label")}
            value={usernameInput}
            onChange={(e) => setUsernameInput(e.target.value)}
            autoComplete="username"
            minLength={3}
            maxLength={20}
            pattern="[a-zA-Z0-9_-]{3,20}"
            disabled={isUsernamePending}
            required
          />
          <p className="text-[11px] text-muted">{t("account_username_hint")}</p>
          {usernameFeedback && (
            <AlertBanner tone={usernameFeedback.type === "error" ? "error" : "success"}>
              {usernameFeedback.text}
            </AlertBanner>
          )}
          <div className="flex justify-end">
            <Button type="submit" size="sm" disabled={isUsernamePending || !isUsernameDirty}>
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>{isUsernamePending ? t("saving") : t("account_username_save_btn")}</span>
            </Button>
          </div>
        </form>
      </InsetExpandableRow>

      <InsetExpandableRow
        icon={<KeyRound className="w-4 h-4" aria-hidden="true" />}
        title={t("account_password_title")}
      >
        <form onSubmit={handlePasswordSubmit} className="flex flex-col gap-3 pt-1">
          <PasswordInput
            label={t("account_current_password_label")}
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            autoComplete="current-password"
            disabled={isPasswordPending}
            required
          />
          <PasswordInput
            label={t("account_new_password_label")}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            autoComplete="new-password"
            minLength={MIN_PASSWORD_LENGTH}
            maxLength={MAX_PASSWORD_LENGTH}
            disabled={isPasswordPending}
            required
          />
          <PasswordInput
            label={t("account_confirm_password_label")}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            autoComplete="new-password"
            minLength={MIN_PASSWORD_LENGTH}
            maxLength={MAX_PASSWORD_LENGTH}
            disabled={isPasswordPending}
            required
          />
          {passwordFeedback && (
            <AlertBanner tone={passwordFeedback.type === "error" ? "error" : "success"}>
              {passwordFeedback.text}
            </AlertBanner>
          )}
          <div className="flex justify-end">
            <Button type="submit" size="sm" disabled={isPasswordPending || !isPasswordFilled}>
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>{isPasswordPending ? t("saving") : t("account_password_save_btn")}</span>
            </Button>
          </div>
        </form>
      </InsetExpandableRow>
    </>
  )
}
