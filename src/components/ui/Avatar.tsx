import { cn } from "./GlassPanel"

interface AvatarProps {
  name: string
  src?: string | null
  size?: number
  className?: string
}

const ALPHA_IMAGE_RE = /\.(?:png|webp|gif|avif)(?:[?#].*)?$/i

/** User avatar with initials fallback; alpha-capable formats blend directly without a circular mask or background. */
export function Avatar({ name, src, size = 32, className }: AvatarProps) {
  const initials = name.trim().slice(0, 2).toUpperCase() || "?"
  const supportsAlpha = src ? ALPHA_IMAGE_RE.test(src) : false
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center shrink-0 text-primary-text font-status font-semibold",
        supportsAlpha ? "bg-transparent" : "overflow-hidden rounded-full",
        !src && "bg-primary-tint",
        className
      )}
      style={{ width: size, height: size, fontSize: Math.max(10, Math.round(size * 0.38)) }}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          className={cn("w-full h-full", supportsAlpha ? "object-contain" : "object-cover")}
        />
      ) : (
        initials
      )}
    </span>
  )
}
