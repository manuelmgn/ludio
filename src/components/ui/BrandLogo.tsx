import { Gamepad2 } from "lucide-react"
import { cn } from "./GlassPanel"

interface BrandLogoProps {
  size?: "sm" | "lg"
  interactive?: boolean
  className?: string
}

/**
 * Unified DEX brand mark used across the Navbar, auth pages, and offline screen.
 */
export function BrandLogo({
  size = "sm",
  interactive = false,
  className,
}: BrandLogoProps) {
  const isLarge = size === "lg"

  return (
    <span className={cn("inline-flex items-center gap-2.5 whitespace-nowrap", className)}>
      <span
        className={cn(
          "rounded-xl bg-gradient-to-br from-purple-500 to-purple-800 border border-purple-300/40 flex items-center justify-center shadow-[0_0_18px_rgba(168,85,247,0.45),inset_0_1px_0_rgba(255,255,255,0.3)]",
          isLarge ? "w-10 h-10" : "w-8 h-8",
          interactive &&
            "group-hover:scale-105 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
        )}
      >
        <Gamepad2
          className={cn("text-white", isLarge ? "w-5 h-5" : "w-4 h-4")}
          aria-hidden="true"
        />
      </span>
      <span
        className={cn(
          "font-pixel text-white tracking-widest leading-none drop-shadow-[0_0_14px_rgba(168,85,247,0.55)]",
          isLarge ? "text-4xl" : "text-[1.75rem]",
          interactive && "group-hover:text-primary-hover transition-colors"
        )}
      >
        DEX
      </span>
    </span>
  )
}
