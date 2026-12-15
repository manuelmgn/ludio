import { Star, StarHalf } from "lucide-react"
import { cn } from "./GlassPanel"

interface StarRatingDisplayProps {
  /** 0–5, halves allowed (e.g. an average). */
  value: number | null
  size?: "xs" | "sm" | "md"
  showValue?: boolean
  /** Shown when there is no rating. */
  emptyLabel?: string
  className?: string
}

const ICON = { xs: "w-3 h-3", sm: "w-3.5 h-3.5", md: "w-4 h-4" } as const

/** Read-only star rating with half-star support. */
export function StarRatingDisplay({
  value,
  size = "sm",
  showValue = false,
  emptyLabel,
  className,
}: StarRatingDisplayProps) {
  if (value == null || value <= 0) {
    return emptyLabel ? <span className={cn("text-xs text-label-tertiary", className)}>{emptyLabel}</span> : null
  }
  const rounded = Math.round(value * 2) / 2
  const icon = ICON[size]

  return (
    <span className={cn("inline-flex items-center gap-1", className)} role="img" aria-label={`${value} / 5`}>
      <span className="inline-flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((n) => {
          const full = rounded >= n
          const half = !full && rounded >= n - 0.5
          return (
            <span key={n} className="relative inline-flex">
              <Star className={cn(icon, "text-label-quaternary")} aria-hidden="true" />
              {(full || half) && (
                <span className="absolute inset-0 inline-flex">
                  {full ? (
                    <Star className={cn(icon, "fill-star text-star")} aria-hidden="true" />
                  ) : (
                    <StarHalf className={cn(icon, "fill-star text-star")} aria-hidden="true" />
                  )}
                </span>
              )}
            </span>
          )
        })}
      </span>
      {showValue && (
        <span className="font-mono text-xs text-star tabular-nums">
          {value.toLocaleString("gl-ES", { maximumFractionDigits: 1 })}
        </span>
      )}
    </span>
  )
}
