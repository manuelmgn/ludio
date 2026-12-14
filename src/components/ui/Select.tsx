import React, { useId } from "react"
import { ChevronDown } from "lucide-react"
import { cn } from "./GlassPanel"

export interface SelectProps extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "size"> {
  label?: string
  error?: string
  size?: "sm" | "md"
  fullWidth?: boolean
  wrapperClassName?: string
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  (
    {
      className,
      label,
      error,
      id,
      size = "md",
      fullWidth = true,
      wrapperClassName,
      "aria-describedby": ariaDescribedBy,
      children,
      ...props
    },
    ref
  ) => {
    const generatedId = useId()
    const selectId = id ?? generatedId
    const errorId = error ? `${selectId}-error` : undefined
    const describedBy = [ariaDescribedBy, errorId].filter(Boolean).join(" ") || undefined
    const isCompact = size === "sm"

    return (
      <div className={cn("flex flex-col gap-1.5", fullWidth ? "w-full" : "w-auto", wrapperClassName)}>
        {label && (
          <label
            htmlFor={selectId}
            className="text-[11px] font-mono font-medium text-zinc-400 uppercase tracking-wider"
          >
            {label}
          </label>
        )}
        <div className={cn("relative", fullWidth ? "w-full" : "w-auto")}>
          <select
            id={selectId}
            ref={ref}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            className={cn(
              "appearance-none rounded-xl border border-white/10 bg-[#0b0b12]/85 text-zinc-100 focus:outline-2 focus:outline-transparent shadow-[inset_0_1px_2px_rgba(0,0,0,0.45)]",
              "hover:border-white/20 focus:border-primary/60 focus:ring-2 focus:ring-primary/20 transition-all font-sans cursor-pointer disabled:opacity-50",
              fullWidth ? "w-full" : "w-auto",
              isCompact
                ? "pl-3 pr-8 py-2 text-xs text-zinc-200"
                : "min-h-[44px] sm:min-h-0 pl-4 pr-10 py-2.5 text-base sm:text-sm",
              error && "border-rose-500/50 focus:border-rose-500 focus:ring-rose-500/25",
              className
            )}
            {...props}
          >
            {children}
          </select>
          <ChevronDown
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute top-1/2 -translate-y-1/2 text-zinc-400",
              isCompact ? "right-2.5 w-3.5 h-3.5" : "right-3 w-4 h-4"
            )}
          />
        </div>
        {error && (
          <span id={errorId} role="alert" className="text-xs text-rose-400 font-sans mt-0.5">
            {error}
          </span>
        )}
      </div>
    )
  }
)
Select.displayName = "Select"
