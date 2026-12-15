"use client"

import { useId, useRef, useState } from "react"
import { X } from "lucide-react"
import { useLanguage } from "@/contexts/LanguageContext"
import { normalizeCompanionNames } from "@/lib/validation"
import { FieldLabel } from "@/components/ui/FieldLabel"
import { cn } from "@/components/ui/GlassPanel"

interface CompanionInputProps {
  value: string[]
  suggestions: string[]
  onChange: (companions: string[]) => void
  disabled?: boolean
}

export function filterCompanionSuggestions(
  suggestions: string[],
  selected: string[],
  draft: string
): string[] {
  const query = draft.trim().toLowerCase()
  const selectedNames = new Set(selected.map((name) => name.toLowerCase()))
  return suggestions
    .filter((name) => {
      const normalizedName = name.toLowerCase()
      return !selectedNames.has(normalizedName) && normalizedName.includes(query)
    })
    .slice(0, 8)
}

export function CompanionInput({
  value,
  suggestions,
  onChange,
  disabled = false,
}: CompanionInputProps) {
  const { t } = useLanguage()
  const inputId = useId()
  const listboxId = `${inputId}-suggestions`
  const inputRef = useRef<HTMLInputElement>(null)
  const [draft, setDraft] = useState("")
  const [isOpen, setIsOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const filteredSuggestions = filterCompanionSuggestions(suggestions, value, draft)
  const activeSuggestion = activeIndex >= 0 ? filteredSuggestions[activeIndex] : undefined
  const showSuggestions = isOpen && filteredSuggestions.length > 0

  const addNames = (raw: string) => {
    if (raw.trim()) onChange(normalizeCompanionNames([...value, raw]))
    setDraft("")
    setActiveIndex(-1)
  }

  const selectSuggestion = (name: string) => {
    addNames(name)
    setIsOpen(true)
    inputRef.current?.focus()
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault()
      if (showSuggestions && activeSuggestion) {
        selectSuggestion(activeSuggestion)
      } else {
        addNames(draft)
      }
      return
    }
    if (event.key === "Backspace" && !draft && value.length > 0) {
      onChange(value.slice(0, -1))
      return
    }
    if (event.key === "ArrowDown" && filteredSuggestions.length > 0) {
      event.preventDefault()
      setActiveIndex(
        isOpen && activeIndex >= 0 ? (activeIndex + 1) % filteredSuggestions.length : 0
      )
      setIsOpen(true)
      return
    }
    if (event.key === "ArrowUp" && filteredSuggestions.length > 0) {
      event.preventDefault()
      setActiveIndex(
        isOpen && activeIndex >= 0
          ? (activeIndex - 1 + filteredSuggestions.length) % filteredSuggestions.length
          : filteredSuggestions.length - 1
      )
      setIsOpen(true)
      return
    }
    if (event.key === "Escape") {
      setIsOpen(false)
      setActiveIndex(-1)
    }
  }

  return (
    <div className="flex w-full flex-col gap-1.5">
      <FieldLabel htmlFor={inputId}>{t("playthrough_company_label")}</FieldLabel>
      <div className="relative">
        <div
          onClick={() => {
            if (!disabled) inputRef.current?.focus()
          }}
          className={cn(
            "flex min-h-[44px] w-full cursor-text flex-wrap items-center gap-1.5 rounded-xl border border-transparent bg-surface-grouped px-3 py-2 transition-colors focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/25",
            disabled && "cursor-not-allowed opacity-60"
          )}
        >
          {value.map((name) => (
            <span
              key={name.toLowerCase()}
              className="inline-flex max-w-full items-center gap-1 rounded-lg bg-primary-tint px-2 py-1 text-xs font-medium text-primary-text"
            >
              <span className="truncate">{name}</span>
              <button
                type="button"
                disabled={disabled}
                aria-label={`${t("playthrough_company_remove")} ${name}`}
                onMouseDown={(event) => event.preventDefault()}
                onClick={(event) => {
                  event.stopPropagation()
                  onChange(value.filter((item) => item.toLowerCase() !== name.toLowerCase()))
                }}
                className="shrink-0 rounded p-0.5 hover:bg-fill-tertiary disabled:cursor-not-allowed"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </span>
          ))}
          <input
            ref={inputRef}
            id={inputId}
            type="text"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={showSuggestions}
            aria-controls={listboxId}
            aria-activedescendant={
              showSuggestions && activeSuggestion ? `${listboxId}-${activeIndex}` : undefined
            }
            aria-describedby={`${inputId}-hint`}
            disabled={disabled}
            value={draft}
            placeholder={value.length === 0 ? t("playthrough_company_placeholder") : ""}
            onFocus={() => setIsOpen(true)}
            onBlur={() => {
              addNames(draft)
              setIsOpen(false)
            }}
            onChange={(event) => {
              const nextDraft = event.target.value
              if (nextDraft.includes(",")) {
                addNames(nextDraft)
              } else {
                setDraft(nextDraft)
                setActiveIndex(-1)
                setIsOpen(true)
              }
            }}
            onKeyDown={handleKeyDown}
            className="min-w-28 flex-1 bg-transparent px-1 py-1 text-base text-foreground outline-none placeholder:text-label-tertiary sm:text-sm"
          />
        </div>

        {showSuggestions && (
          <ul
            id={listboxId}
            role="listbox"
            aria-label={t("playthrough_company_suggestions")}
            className="absolute left-0 right-0 top-full z-30 mt-1 max-h-56 overflow-y-auto rounded-xl border border-separator-strong bg-surface-elevated p-1.5 shadow-2xl"
          >
            {filteredSuggestions.map((name, index) => (
              <li
                id={`${listboxId}-${index}`}
                key={name.toLowerCase()}
                role="option"
                aria-selected={index === activeIndex}
                onMouseDown={(event) => event.preventDefault()}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => selectSuggestion(name)}
                className={cn(
                  "cursor-pointer rounded-lg px-3 py-2 text-sm text-foreground",
                  index === activeIndex && "bg-fill-tertiary"
                )}
              >
                {name}
              </li>
            ))}
          </ul>
        )}
      </div>
      <p id={`${inputId}-hint`} className="text-xs text-label-tertiary">
        {t("playthrough_company_hint")}
      </p>
    </div>
  )
}
