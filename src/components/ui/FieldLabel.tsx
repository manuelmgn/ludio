import React from "react"
import { cn } from "./GlassPanel"

/** Shared label for Input / Select / FileInput so every form field reads the same. */
export function FieldLabel({
  className,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={cn("text-[11px] font-status font-medium text-muted uppercase tracking-[0.08em]", className)}
      {...props}
    />
  )
}
