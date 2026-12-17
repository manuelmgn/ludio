"use client"

import React, { useEffect, useRef, useState } from "react"
import { Calendar } from "lucide-react"
import { Input, type InputProps } from "./Input"
import { cn } from "./GlassPanel"
import { useLanguage } from "@/contexts/LanguageContext"
import { isoToDisplayDate, normalizeDisplayDateInput, parseDisplayDateToIso, toPickerIsoDate } from "@/lib/date-input"
import { MAX_DATE_YEAR, MIN_DATE_YEAR } from "@/lib/validation"

export interface DateInputProps
  extends Omit<InputProps, "type" | "value" | "defaultValue" | "onChange" | "endAdornment"> {
  /** Controlled ISO date string (`YYYY-MM-DD`, or `YYYY-MM` / `YYYY` when `allowPartial`). */
  value?: string | null
  /** Uncontrolled initial ISO date string. */
  defaultValue?: string | null
  /** Called with the canonical ISO string (`YYYY-MM-DD`, `YYYY-MM`, `YYYY`, or `""`). */
  onChange?: (isoValue: string) => void
  /** Allow partial dates (`mm/yyyy` or `yyyy`) in addition to `dd/mm/yyyy`. */
  allowPartial?: boolean
  onValidityChange?: (valid: boolean) => void
}

/**
 * Frontend date input that always displays and accepts `dd/mm/yyyy` with a native
 * calendar picker button, while emitting/submitting canonical ISO (`YYYY-MM-DD`)
 * values to state and `FormData` so the backend stays untouched.
 */
export function DateInput({
  name,
  value,
  defaultValue,
  onChange,
  allowPartial = false,
  onValidityChange,
  disabled,
  placeholder = "dd/mm/yyyy",
  error,
  className,
  onBlur,
  ...props
}: DateInputProps) {
  const { t } = useLanguage()
  const isControlled = value !== undefined
  const initialIso = isControlled ? (value ?? "") : (defaultValue ?? "")

  const [internalIso, setInternalIso] = useState<string>(initialIso)
  const [prevPropIso, setPrevPropIso] = useState<string>(initialIso)
  const [displayText, setDisplayText] = useState<string>(() => isoToDisplayDate(initialIso))
  const [formatError, setFormatError] = useState<string | undefined>(undefined)

  const textInputRef = useRef<HTMLInputElement>(null)
  const pickerRef = useRef<HTMLInputElement>(null)

  const currentIso = isControlled ? (value ?? "") : internalIso

  // Sync display text when a controlled value changes externally
  if (isControlled && currentIso !== prevPropIso) {
    setPrevPropIso(currentIso)
    const parsedCurrent = parseDisplayDateToIso(displayText, allowPartial)
    if (!parsedCurrent.valid || parsedCurrent.iso !== currentIso) {
      setDisplayText(isoToDisplayDate(currentIso))
      setFormatError(undefined)
    }
  }

  const commitIso = (iso: string) => {
    if (!isControlled) {
      setInternalIso(iso)
    }
    onChange?.(iso)
  }

  const handleTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextText = normalizeDisplayDateInput(e.target.value, allowPartial)
    setDisplayText(nextText)
    setFormatError(undefined)

    const parsed = parseDisplayDateToIso(nextText, allowPartial)
    if (parsed.valid) {
      e.currentTarget.setCustomValidity("")
      commitIso(parsed.iso)
    } else {
      e.currentTarget.setCustomValidity(t("date_invalid_format"))
    }
  }

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    const parsed = parseDisplayDateToIso(displayText, allowPartial)
    if (parsed.valid) {
      setDisplayText(parsed.display)
      setFormatError(undefined)
      e.currentTarget.setCustomValidity("")
      if (parsed.iso !== currentIso) {
        commitIso(parsed.iso)
      }
    } else {
      const invalidMsg = t("date_invalid_format")
      setFormatError(invalidMsg)
      e.currentTarget.setCustomValidity(invalidMsg)
    }
    onBlur?.(e)
  }

  const handlePickerChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const parsed = parseDisplayDateToIso(e.target.value)
    setDisplayText(parsed.display)
    if (parsed.valid) {
      setFormatError(undefined)
      textInputRef.current?.setCustomValidity("")
      commitIso(parsed.iso)
    } else {
      const invalidMsg = t("date_invalid_format")
      setFormatError(invalidMsg)
      textInputRef.current?.setCustomValidity(invalidMsg)
    }
  }

  const openCalendar = () => {
    const picker = pickerRef.current
    if (!picker || disabled) return
    if (typeof picker.showPicker === "function") {
      try {
        picker.showPicker()
        return
      } catch {
        // Fallback for browsers that disallow programmatic showPicker
      }
    }
    picker.focus()
    picker.click()
  }

  const pickerValue = toPickerIsoDate(currentIso)

  useEffect(() => {
    onValidityChange?.(parseDisplayDateToIso(displayText, allowPartial).valid)
    return () => onValidityChange?.(true)
  }, [allowPartial, displayText, onValidityChange])

  return (
    <div className="relative w-full">
      {name && <input type="hidden" name={name} value={currentIso} disabled={disabled} />}
      <Input
        ref={textInputRef}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={displayText}
        onChange={handleTextChange}
        onBlur={handleBlur}
        placeholder={placeholder}
        disabled={disabled}
        error={error ?? formatError}
        className={cn(className, "pr-10")}
        endAdornment={
          <div className="relative flex items-center">
            <button
              type="button"
              onClick={openCalendar}
              disabled={disabled}
              aria-label={t("date_open_calendar")}
              title={t("date_open_calendar")}
              className="p-1.5 rounded-lg text-muted hover:text-foreground hover:bg-fill-tertiary transition-colors cursor-pointer disabled:opacity-40"
            >
              <Calendar className="w-4 h-4" aria-hidden="true" />
            </button>
            <input
              ref={pickerRef}
              type="date"
              tabIndex={-1}
              aria-hidden="true"
              disabled={disabled}
              min={`${MIN_DATE_YEAR}-01-01`}
              max={`${MAX_DATE_YEAR}-12-31`}
              value={pickerValue}
              onChange={handlePickerChange}
              className="absolute right-0 bottom-0 w-8 h-8 opacity-0 pointer-events-none"
            />
          </div>
        }
        {...props}
      />
    </div>
  )
}
