import React, { useId } from "react"
import { cn } from "./GlassPanel"

export interface FileInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {
  label?: string
}

/**
 * Styled image/file picker matching the Dex obsidian glass aesthetic.
 */
export const FileInput = React.forwardRef<HTMLInputElement, FileInputProps>(
  ({ className, label, id, ...props }, ref) => {
    const generatedId = useId()
    const inputId = id ?? generatedId

    return (
      <div className="flex flex-col gap-1.5 w-full">
        {label && (
          <label
            htmlFor={inputId}
            className="text-[11px] text-zinc-400 font-mono uppercase tracking-wider"
          >
            {label}
          </label>
        )}
        <input
          id={inputId}
          ref={ref}
          type="file"
          className={cn(
            "text-xs text-zinc-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-medium file:bg-primary/20 file:text-purple-200 hover:file:bg-primary/30 transition-colors cursor-pointer bg-[#0b0b12]/80 rounded-xl p-2 border border-dashed border-white/15 hover:border-primary/40 disabled:opacity-50",
            className
          )}
          {...props}
        />
      </div>
    )
  }
)
FileInput.displayName = "FileInput"
