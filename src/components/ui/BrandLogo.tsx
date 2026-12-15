import { useId } from "react"
import { cn } from "./GlassPanel"

type LogoVariant = "sculpted" | "soft"

interface BrandLogoProps {
  size?: "sm" | "lg"
  /** `sculpted` = 1.1 D-Pad Esculpido (default). `soft` = 1.0 D-Pad Suave (favicon / backup). */
  variant?: LogoVariant
  showWordmark?: boolean
  interactive?: boolean
  className?: string
}

const SQUIRCLE = "rounded-[22%] overflow-hidden shrink-0"

/**
 * App mark. SVG gradient/filter ids MUST be unique per instance (`useId`):
 * a duplicated id inside a `display:none` subtree (e.g. the hidden desktop sidebar)
 * breaks the `url(#id)` reference of every other visible instance.
 */
export function LogoMark({
  px,
  variant = "sculpted",
  className,
}: {
  px: number
  variant?: LogoVariant
  className?: string
}) {
  const uid = useId().replace(/:/g, "")
  const bg = `${uid}-bg`
  const pad = `${uid}-pad`
  const shadow = `${uid}-sh`

  if (variant === "soft") {
    return (
      <svg width={px} height={px} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={cn(SQUIRCLE, className)}>
        <defs>
          <linearGradient id={bg} x1="12" y1="4" x2="54" y2="62" gradientUnits="userSpaceOnUse">
            <stop stopColor="#7D7AFF" />
            <stop offset="0.52" stopColor="#5E5CE6" />
            <stop offset="1" stopColor="#3B38AD" />
          </linearGradient>
        </defs>
        <rect width="64" height="64" fill={`url(#${bg})`} />
        <rect x="24.5" y="13.5" width="15" height="37" rx="5.5" fill="white" fillOpacity="0.96" />
        <rect x="13.5" y="24.5" width="37" height="15" rx="5.5" fill="white" fillOpacity="0.96" />
        <circle cx="32" cy="32" r="4.2" fill="#5E5CE6" />
      </svg>
    )
  }

  return (
    <svg width={px} height={px} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={cn(SQUIRCLE, className)}>
      <defs>
        <linearGradient id={bg} x1="10" y1="2" x2="54" y2="62" gradientUnits="userSpaceOnUse">
          <stop stopColor="#8380FF" />
          <stop offset="0.5" stopColor="#5E5CE6" />
          <stop offset="1" stopColor="#35329E" />
        </linearGradient>
        <linearGradient id={pad} x1="32" y1="12" x2="32" y2="52" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#E6E5FF" />
        </linearGradient>
        <filter id={shadow} x="8" y="10" width="48" height="48" filterUnits="userSpaceOnUse">
          <feDropShadow dx="0" dy="2.2" stdDeviation="2" floodColor="#1A1859" floodOpacity="0.45" />
        </filter>
      </defs>
      <rect width="64" height="64" fill={`url(#${bg})`} />
      <g filter={`url(#${shadow})`}>
        <path
          d="M25.5 18C25.5 15.2386 27.7386 13 30.5 13H33.5C36.2614 13 38.5 15.2386 38.5 18V25.5H46C48.7614 25.5 51 27.7386 51 30.5V33.5C51 36.2614 48.7614 38.5 46 38.5H38.5V46C38.5 48.7614 36.2614 51 33.5 51H30.5C27.7386 51 25.5 48.7614 25.5 46V38.5H18C15.2386 38.5 13 36.2614 13 33.5V30.5C13 27.7386 15.2386 25.5 18 25.5H25.5V18Z"
          fill={`url(#${pad})`}
        />
      </g>
      <path d="M32 17L34.5 20.5H29.5L32 17Z" fill="#5E5CE6" fillOpacity="0.42" />
      <path d="M32 47L29.5 43.5H34.5L32 47Z" fill="#5E5CE6" fillOpacity="0.42" />
      <path d="M17 32L20.5 29.5V34.5L17 32Z" fill="#5E5CE6" fillOpacity="0.42" />
      <path d="M47 32L43.5 34.5V29.5L47 32Z" fill="#5E5CE6" fillOpacity="0.42" />
      <circle cx="32" cy="32" r="4.6" fill="#5250D6" />
      <circle cx="32" cy="32.6" r="3.4" fill="#6F6DF2" fillOpacity="0.55" />
    </svg>
  )
}

/** Unified DEX brand: logo mark + pixel wordmark (Navbar/Sidebar, auth pages, offline screen). */
export function BrandLogo({
  size = "sm",
  variant = "sculpted",
  showWordmark = true,
  interactive = false,
  className,
}: BrandLogoProps) {
  const isLarge = size === "lg"

  return (
    <span className={cn("inline-flex items-center gap-2.5 whitespace-nowrap", className)}>
      <LogoMark
        px={isLarge ? 44 : 32}
        variant={variant}
        className={cn(
          interactive && "group-hover:scale-105 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
        )}
      />
      {showWordmark && (
        <span
          className={cn(
            "font-pixel text-white tracking-widest leading-none",
            isLarge ? "text-4xl" : "text-[1.75rem]",
            interactive && "group-hover:text-primary-hover transition-colors"
          )}
        >
          DEX
        </span>
      )}
    </span>
  )
}
