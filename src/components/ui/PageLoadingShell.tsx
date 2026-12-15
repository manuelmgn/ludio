import { ViewTransition } from "react"
import { cn } from "@/components/ui/GlassPanel"

export type PageLoadingVariant =
  | "generic"
  | "home"
  | "library"
  | "search"
  | "stats"
  | "detail"
  | "settings"

interface PageLoadingShellProps {
  variant?: PageLoadingVariant
  label?: string
}

function PosterGridSkeleton({ count = 10, cols }: { count?: number; cols: string }) {
  return (
    <div className={cn("grid gap-4 w-full", cols)}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="flex flex-col gap-2">
          <div className="w-full aspect-[3/4] rounded-xl skeleton-shimmer" />
          <div className="h-3.5 w-4/5 rounded skeleton-shimmer" />
          <div className="h-2.5 w-1/2 rounded skeleton-shimmer" />
        </div>
      ))}
    </div>
  )
}

function InsetRowsSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="rounded-2xl bg-surface border border-separator overflow-hidden divide-y divide-separator">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center justify-between gap-3 px-4 py-3.5">
          <div className="h-3.5 w-32 rounded skeleton-shimmer" />
          <div className="h-3.5 w-20 rounded skeleton-shimmer" />
        </div>
      ))}
    </div>
  )
}

/**
 * Unified loading skeleton matching each redesigned iOS Graphite screen 1:1
 * so Suspense handoffs never cause layout shift.
 */
export function PageLoadingShell({
  variant = "generic",
  label = "Cargando contido...",
}: PageLoadingShellProps) {
  return (
    <ViewTransition exit="skeleton-exit" default="none">
      <div
        role="status"
        aria-busy="true"
        aria-live="polite"
        className="flex flex-1 flex-col items-center px-3 sm:px-6 py-6 sm:py-8 skeleton-delay-enter"
      >
        <span className="sr-only">{label}</span>

        {variant === "home" && <HomeSkeleton />}
        {variant === "library" && <LibrarySkeleton />}
        {variant === "search" && <SearchSkeleton />}
        {variant === "stats" && <StatsSkeleton />}
        {variant === "detail" && <DetailSkeleton />}
        {variant === "settings" && <SettingsSkeleton />}
        {variant === "generic" && <GenericSkeleton />}
      </div>
    </ViewTransition>
  )
}

function HomeSkeleton() {
  return (
    <div className="w-full max-w-6xl flex flex-col gap-7">
      <div className="flex items-center justify-between gap-4">
        <div className="h-8 w-48 rounded-xl skeleton-shimmer" />
        <div className="h-9 w-32 rounded-xl skeleton-shimmer hidden sm:block" />
      </div>

      <div className="flex flex-col gap-2.5">
        <div className="h-3 w-28 rounded skeleton-shimmer" />
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-3 sm:gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className={cn("flex flex-col gap-2", i === 3 && "hidden sm:flex")}>
              <div className="w-full aspect-[3/4] rounded-xl skeleton-shimmer" />
              <div className="h-3.5 w-4/5 rounded skeleton-shimmer" />
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="rounded-2xl bg-surface border border-separator px-4 py-3 flex flex-col gap-2">
            <div className="h-3 w-20 rounded skeleton-shimmer" />
            <div className="h-6 w-12 rounded-lg skeleton-shimmer" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <div className="lg:col-span-3 flex flex-col gap-2.5">
          <div className="h-3 w-32 rounded skeleton-shimmer" />
          <InsetRowsSkeleton rows={4} />
        </div>
        <div className="lg:col-span-2 flex flex-col gap-2.5">
          <div className="h-3 w-24 rounded skeleton-shimmer" />
          <div className="rounded-2xl bg-surface border border-separator p-4 h-44 flex flex-col gap-3">
            <div className="h-4 w-40 rounded skeleton-shimmer" />
            <div className="h-3 w-full rounded skeleton-shimmer" />
            <div className="h-3 w-5/6 rounded skeleton-shimmer" />
          </div>
        </div>
      </div>
    </div>
  )
}

function LibrarySkeleton() {
  return (
    <div className="w-full max-w-6xl flex flex-col gap-5">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-baseline gap-2.5">
          <div className="h-8 w-36 rounded-xl skeleton-shimmer" />
          <div className="h-4 w-8 rounded skeleton-shimmer" />
        </div>
        <div className="h-9 w-32 rounded-xl skeleton-shimmer hidden sm:block" />
      </div>

      {/* Mobile 1-row toolbar */}
      <div className="flex md:hidden items-center gap-2">
        <div className="flex-1 h-9 rounded-[10px] skeleton-shimmer" />
        <div className="w-20 h-9 rounded-[10px] skeleton-shimmer" />
        <div className="w-9 h-9 rounded-[10px] skeleton-shimmer" />
      </div>

      {/* Desktop 1-line filter bar */}
      <div className="hidden md:flex items-center gap-2">
        <div className="h-9 w-24 rounded-[10px] skeleton-shimmer" />
        <div className="h-9 w-28 rounded-[10px] skeleton-shimmer" />
        <div className="h-9 w-24 rounded-[10px] skeleton-shimmer" />
        <div className="h-9 flex-1 rounded-[10px] skeleton-shimmer" />
        <div className="h-9 w-28 rounded-[10px] skeleton-shimmer" />
        <div className="h-9 w-20 rounded-[10px] skeleton-shimmer" />
      </div>

      <PosterGridSkeleton
        count={10}
        cols="grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5"
      />
    </div>
  )
}

function SearchSkeleton() {
  return (
    <div className="w-full max-w-6xl flex flex-col gap-6">
      <div className="h-8 w-32 rounded-xl skeleton-shimmer" />
      <div className="h-[54px] w-full rounded-2xl bg-surface border border-separator p-2">
        <div className="h-full w-full rounded-xl skeleton-shimmer" />
      </div>
      <div className="flex flex-wrap gap-2">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-8 w-24 rounded-full skeleton-shimmer" />
        ))}
      </div>
      <PosterGridSkeleton
        count={12}
        cols="grid-cols-2 sm:grid-cols-4 lg:grid-cols-6"
      />
    </div>
  )
}

function StatsSkeleton() {
  return (
    <div className="w-full max-w-6xl flex flex-col gap-7">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="h-8 w-40 rounded-xl skeleton-shimmer" />
        <div className="h-9 w-48 rounded-[10px] skeleton-shimmer" />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="rounded-2xl bg-surface border border-separator px-4 py-3 flex flex-col gap-2">
            <div className="h-3 w-20 rounded skeleton-shimmer" />
            <div className="h-6 w-14 rounded-lg skeleton-shimmer" />
          </div>
        ))}
      </div>

      <div className="rounded-2xl bg-surface border border-separator p-4 flex flex-col gap-4">
        <div className="h-2.5 w-full rounded-full skeleton-shimmer" />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-8 rounded-xl skeleton-shimmer" />
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <InsetRowsSkeleton rows={5} />
        <InsetRowsSkeleton rows={4} />
      </div>
    </div>
  )
}

function DetailSkeleton() {
  return (
    <div className="w-full max-w-6xl flex flex-col gap-7">
      <div className="h-5 w-24 rounded-lg skeleton-shimmer" />

      <div className="flex items-start sm:items-center gap-4 sm:gap-6">
        <div className="w-24 sm:w-44 shrink-0 aspect-[3/4] rounded-2xl skeleton-shimmer" />
        <div className="flex-1 min-w-0 flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <div className="h-5 w-20 rounded-md skeleton-shimmer" />
            <div className="h-4 w-32 rounded skeleton-shimmer" />
          </div>
          <div className="h-8 sm:h-10 w-3/4 rounded-xl skeleton-shimmer" />
          <div className="h-4 w-44 rounded skeleton-shimmer" />
          <div className="hidden sm:flex gap-2.5 pt-1">
            <div className="h-9 w-32 rounded-xl skeleton-shimmer" />
            <div className="h-9 w-28 rounded-xl skeleton-shimmer" />
          </div>
        </div>
      </div>

      <div className="flex sm:hidden gap-2">
        <div className="h-9 flex-1 rounded-xl skeleton-shimmer" />
        <div className="h-9 w-28 rounded-xl skeleton-shimmer" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        <div className="lg:col-span-8 flex flex-col gap-6">
          <InsetRowsSkeleton rows={2} />
          <div className="rounded-2xl bg-surface border border-separator p-4 h-40 skeleton-shimmer" />
        </div>
        <div className="lg:col-span-4 flex flex-col gap-6">
          <div className="rounded-2xl bg-surface border border-separator h-14 skeleton-shimmer" />
          <InsetRowsSkeleton rows={4} />
        </div>
      </div>
    </div>
  )
}

function SettingsSkeleton() {
  return (
    <div className="w-full max-w-2xl flex flex-col gap-6">
      <div className="h-8 w-32 rounded-xl skeleton-shimmer" />
      <div className="rounded-2xl bg-surface border border-separator p-4 flex flex-col gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-full skeleton-shimmer shrink-0" />
          <div className="h-9 w-32 rounded-xl skeleton-shimmer" />
        </div>
        <div className="h-11 w-full rounded-xl skeleton-shimmer" />
      </div>
      <InsetRowsSkeleton rows={3} />
      <InsetRowsSkeleton rows={2} />
      <InsetRowsSkeleton rows={3} />
      <InsetRowsSkeleton rows={4} />
    </div>
  )
}

function GenericSkeleton() {
  return (
    <div className="w-full max-w-6xl flex flex-col gap-6">
      <div className="h-8 w-44 rounded-xl skeleton-shimmer" />
      <InsetRowsSkeleton rows={4} />
      <PosterGridSkeleton count={4} cols="grid-cols-2 sm:grid-cols-4" />
    </div>
  )
}
