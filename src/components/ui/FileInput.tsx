"use client"

import React, { useId, useRef, useState } from "react"
import { ImagePlus, X } from "lucide-react"
import { cn } from "./GlassPanel"
import { FieldLabel } from "./FieldLabel"

export interface FileInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type" | "value"> {
  label?: string
  /** Text of the pill button (e.g. "Captura"). */
  buttonLabel?: string
}

/**
 * Custom file picker: a pill button (never the native "Choose File") plus the
 * selected file name with a clear button. The real <input type="file"> stays in the
 * form (name/ref/onChange work as usual).
 */
export const FileInput = React.forwardRef<HTMLInputElement, FileInputProps>(
  ({ className, label, buttonLabel, id, onChange, disabled, ...props }, forwardedRef) => {
    const generatedId = useId()
    const inputId = id ?? generatedId
    const innerRef = useRef<HTMLInputElement | null>(null)
    const [fileName, setFileName] = useState("")

    const setRefs = (node: HTMLInputElement | null) => {
      innerRef.current = node
      if (typeof forwardedRef === "function") forwardedRef(node)
      else if (forwardedRef) forwardedRef.current = node
    }

    const clear = () => {
      if (innerRef.current) {
        innerRef.current.value = ""
        innerRef.current.dispatchEvent(new Event("change", { bubbles: true }))
      }
    }

    return (
      <div className="flex flex-col gap-1.5 w-full">
        {label && <FieldLabel htmlFor={inputId}>{label}</FieldLabel>}
        <div className="flex items-center gap-2 min-w-0">
          <label
            htmlFor={inputId}
            className={cn(
              "inline-flex items-center gap-2 shrink-0 rounded-xl bg-fill-secondary px-3.5 min-h-[40px] sm:min-h-0 sm:py-2 text-sm font-semibold text-foreground cursor-pointer hover:bg-fill transition-colors",
              disabled && "opacity-50 pointer-events-none",
              className
            )}
          >
            <ImagePlus className="w-4 h-4" aria-hidden="true" />
            {buttonLabel ?? "Imaxe"}
          </label>
          {fileName && (
            <span className="inline-flex items-center gap-1 min-w-0 text-xs text-muted">
              <span className="truncate">{fileName}</span>
              <button
                type="button"
                onClick={clear}
                aria-label="Quitar"
                className="shrink-0 p-1 rounded-full hover:bg-fill-tertiary cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </span>
          )}
        </div>
        <input
          id={inputId}
          ref={setRefs}
          type="file"
          className="sr-only"
          disabled={disabled}
          onChange={(e) => {
            setFileName(e.target.files?.[0]?.name ?? "")
            onChange?.(e)
          }}
          {...props}
        />
      </div>
    )
  }
)
FileInput.displayName = "FileInput"
