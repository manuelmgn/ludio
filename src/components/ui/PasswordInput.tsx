"use client"

import React, { useState } from "react"
import { Eye, EyeOff } from "lucide-react"
import { Input, type InputProps } from "./Input"
import { useLanguage } from "@/contexts/LanguageContext"

export interface PasswordInputProps extends Omit<InputProps, "type" | "endAdornment"> {
  showLabel?: string
  hideLabel?: string
}

/**
 * Password field wrapping `<Input>` with a built-in accessible show/hide toggle.
 */
export const PasswordInput = React.forwardRef<HTMLInputElement, PasswordInputProps>(
  ({ showLabel, hideLabel, disabled, ...props }, ref) => {
    const { t } = useLanguage()
    const [visible, setVisible] = useState(false)

    const resolvedShowLabel = showLabel ?? t("account_show_password")
    const resolvedHideLabel = hideLabel ?? t("account_hide_password")

    return (
      <Input
        ref={ref}
        type={visible ? "text" : "password"}
        disabled={disabled}
        endAdornment={
          <button
            type="button"
            onClick={() => setVisible((prev) => !prev)}
            disabled={disabled}
            aria-label={visible ? resolvedHideLabel : resolvedShowLabel}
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
        {...props}
      />
    )
  }
)
PasswordInput.displayName = "PasswordInput"
