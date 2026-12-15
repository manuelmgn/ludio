import { cn } from "./GlassPanel"

interface SkeletonProps {
  className?: string
}

export function Skeleton({ className }: SkeletonProps) {
  return <div aria-hidden="true" className={cn("skeleton-shimmer", className)} />
}
