import React, { useId } from "react"
import { cn } from "./GlassPanel"
import { FieldLabel } from "./FieldLabel"

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
  icon?: React.ReactNode
  endAdornment?: React.ReactNode
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, icon, endAdornment, id, "aria-describedby": ariaDescribedBy, ...props }, ref) => {
    const generatedId = useId()
    const inputId = id ?? generatedId
    const errorId = error ? `${inputId}-error` : undefined
    const describedBy = [ariaDescribedBy, errorId].filter(Boolean).join(" ") || undefined

    return (
      <div className="flex flex-col gap-1.5 w-full">
        {label && <FieldLabel htmlFor={inputId}>{label}</FieldLabel>}
        <div className="relative flex items-center w-full group">
          {icon && (
            <div className="absolute left-3.5 text-muted group-focus-within:text-primary-text transition-colors pointer-events-none flex items-center">
              {icon}
            </div>
          )}
          <input
            id={inputId}
            ref={ref}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            className={cn(
              "w-full min-h-[44px] sm:min-h-0 rounded-xl border border-transparent bg-surface-grouped px-4 py-2.5 text-base sm:text-sm text-foreground placeholder:text-label-tertiary focus:outline-2 focus:outline-transparent",
              "hover:border-separator-strong focus:border-primary focus:ring-2 focus:ring-primary/25 transition-colors font-sans",
              icon && "pl-10",
              endAdornment && "pr-11",
              error && "border-rose-500/50 focus:border-rose-500 focus:ring-rose-500/25",
              className
            )}
            {...props}
          />
          {endAdornment && (
            <div className="absolute right-2.5 flex items-center">
              {endAdornment}
            </div>
          )}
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
Input.displayName = "Input"
