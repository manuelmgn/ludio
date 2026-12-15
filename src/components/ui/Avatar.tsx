import { cn } from "./GlassPanel"

interface AvatarProps {
  name: string
  src?: string | null
  size?: number
  className?: string
}

/** Round user avatar with initials fallback (Sidebar footer, Settings profile). */
export function Avatar({ name, src, size = 32, className }: AvatarProps) {
  const initials = name.trim().slice(0, 2).toUpperCase() || "?"
  const isPng = src ? /\.png(?:[?#].*)?$/i.test(src) : false
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center shrink-0 overflow-hidden rounded-full text-primary-text font-status font-semibold",
        !isPng && "bg-primary-tint",
        className
      )}
      style={{ width: size, height: size, fontSize: Math.max(10, Math.round(size * 0.38)) }}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="w-full h-full object-cover" />
      ) : (
        initials
      )}
    </span>
  )
}
