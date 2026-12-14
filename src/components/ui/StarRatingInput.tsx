"use client"

import { useState } from "react"
import { Star } from "lucide-react"
import { useLanguage } from "@/contexts/LanguageContext"
import { cn } from "./GlassPanel"

interface StarRatingInputProps {
  value: number
  onChange: (nextValue: number) => void
  disabled?: boolean
  size?: "sm" | "md"
  showValue?: boolean
  className?: string
}

export function StarRatingInput({
  value,
  onChange,
  disabled = false,
  size = "md",
  showValue = false,
  className,
}: StarRatingInputProps) {
  const { t } = useLanguage()
  const [hovered, setHovered] = useState(0)
  const activeStars = hovered || value

  return (
    <div
      role="group"
      aria-label={t("star_rating_group")}
      className={cn("inline-flex items-center gap-0.5 sm:gap-1", className)}
      onMouseLeave={() => setHovered(0)}
    >
      {[1, 2, 3, 4, 5].map((star) => {
        const label = `${star} ${star === 1 ? t("star_rating_singular") : t("star_rating_plural")}`
        return (
          <button
            key={star}
            type="button"
            disabled={disabled}
            aria-pressed={star <= value}
            onMouseEnter={() => setHovered(star)}
            onClick={() => {
              setHovered(0)
              onChange(value === star ? 0 : star)
            }}
            className={cn(
              "inline-flex items-center justify-center rounded-lg transition-transform hover:scale-110 disabled:opacity-50 cursor-pointer min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0",
              size === "sm" ? "p-1" : "p-1.5 sm:p-1"
            )}
            title={label}
            aria-label={label}
          >
            <Star
              className={cn(
                "w-5 h-5 transition-colors",
                star <= activeStars
                  ? "fill-amber-400 text-amber-400 drop-shadow-[0_0_8px_rgba(251,191,36,0.35)]"
                  : "text-zinc-600 hover:text-zinc-400"
              )}
              aria-hidden="true"
            />
          </button>
        )
      })}
      {showValue && value > 0 && (
        <span className="text-xs font-mono text-amber-300 ml-1.5 tabular-nums">{value}/5</span>
      )}
    </div>
  )
}
