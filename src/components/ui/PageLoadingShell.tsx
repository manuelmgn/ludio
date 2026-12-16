import { ViewTransition, type ReactNode } from "react"
import { cn } from "@/components/ui/GlassPanel"
import { Skeleton } from "@/components/ui/Skeleton"

export type PageLoadingVariant =
  | "generic"
  | "home"
  | "library"
  | "search"
  | "stats"
  | "detail"
  | "settings"
  | "import"

interface PageLoadingShellProps {
  variant?: PageLoadingVariant
  label?: string
}

function PosterGridSkeleton({ count = 10, cols }: { count?: number; cols: string }) {
  return (
    <div className={cn("grid gap-4 w-full", cols)}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="flex flex-col gap-2">
          <Skeleton className="w-full aspect-[3/4] rounded-xl" />
          <Skeleton className="h-3.5 w-4/5 rounded" />
          <Skeleton className="h-2.5 w-1/2 rounded" />
        </div>
      ))}
    </div>
  )
}

function InsetRowsSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="rounded-2xl bg-surface border border-separator overflow-hidden divide-y divide-separator">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center justify-between gap-3 px-4 py-3.5 min-h-[44px]">
          <Skeleton className="h-3.5 w-32 rounded" />
          <Skeleton className="h-3.5 w-20 rounded" />
        </div>
      ))}
    </div>
  )
}

function SectionSkeleton({
  headingWidth = "w-28",
  action = false,
  className,
  children,
}: {
  headingWidth?: string
  action?: boolean
  className?: string
  children: ReactNode
}) {
  return (
    <section className={className}>
      <div className="flex items-center justify-between gap-3 mb-2.5 px-1">
        <Skeleton className={cn("h-3 rounded", headingWidth)} />
        {action && <Skeleton className="h-3 w-16 rounded" />}
      </div>
      {children}
    </section>
  )
}

/** Route-shaped loading geometry with a single accessible status announcement. */
export function PageLoadingShell({
  variant = "generic",
  label = "Cargando contido...",
}: PageLoadingShellProps) {
  return (
    <ViewTransition enter="skeleton-enter" exit="skeleton-exit" default="none">
      <div
        role="status"
        aria-busy="true"
        aria-live="polite"
        className="flex flex-1 flex-col items-center px-3 sm:px-6 py-6 sm:py-8 skeleton-delay-enter"
      >
        <span className="sr-only">{label}</span>
        <div aria-hidden="true" className="contents">
          {variant === "home" && <HomeSkeleton />}
          {variant === "library" && <LibrarySkeleton />}
          {variant === "search" && <SearchSkeleton />}
          {variant === "stats" && <StatsSkeleton />}
          {variant === "detail" && <DetailSkeleton />}
          {variant === "settings" && <SettingsSkeleton />}
          {variant === "import" && <ImportSkeleton />}
          {variant === "generic" && <GenericSkeleton />}
        </div>
      </div>
    </ViewTransition>
  )
}

function HomeSkeleton() {
  return (
    <div className="w-full max-w-6xl flex flex-col gap-7">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <div className="flex flex-col gap-2.5">
          <Skeleton className="h-7 w-24 rounded-lg md:hidden" />
          <Skeleton className="h-8 w-56 rounded-xl" />
        </div>
        <Skeleton className="h-9 w-32 rounded-xl hidden sm:block" />
      </header>

      <SectionSkeleton headingWidth="w-32" action>
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-3 sm:gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className={cn("flex flex-col gap-2", i === 3 && "hidden sm:flex")}>
              <Skeleton className="w-full aspect-[3/4] rounded-xl" />
              <Skeleton className="h-3.5 w-4/5 rounded" />
              <Skeleton className="h-2.5 w-1/2 rounded" />
            </div>
          ))}
        </div>
      </SectionSkeleton>

      <section aria-label="Métricas" className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="rounded-2xl bg-surface border border-separator px-4 py-3 flex flex-col gap-1">
            <Skeleton className="h-3 w-20 rounded" />
            <Skeleton className="h-6 w-12 rounded-lg" />
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <SectionSkeleton headingWidth="w-32" action className="lg:col-span-3">
          <InsetRowsSkeleton rows={4} />
        </SectionSkeleton>
        <SectionSkeleton headingWidth="w-24" className="lg:col-span-2">
          <div className="rounded-2xl bg-surface border border-separator p-4 h-44 flex flex-col gap-3">
            <Skeleton className="h-4 w-40 rounded" />
            <Skeleton className="h-3 w-full rounded" />
            <Skeleton className="h-3 w-5/6 rounded" />
          </div>
        </SectionSkeleton>
      </div>
    </div>
  )
}

function LibrarySkeleton() {
  return (
    <div className="w-full max-w-6xl flex flex-col gap-5">
      <header className="flex items-center justify-between gap-4">
        <Skeleton className="h-8 w-36 rounded-xl" />
        <Skeleton className="h-9 w-32 rounded-xl hidden sm:block" />
      </header>

      <div className="flex md:hidden items-center gap-2">
        <Skeleton className="flex-1 h-9 rounded-[10px]" />
        <Skeleton className="w-24 h-9 rounded-[10px]" />
        <Skeleton className="w-9 h-9 rounded-[10px]" />
      </div>

      <div className="hidden md:flex items-center gap-2 flex-wrap">
        <Skeleton className="h-9 w-24 rounded-[10px]" />
        <Skeleton className="h-9 w-28 rounded-[10px]" />
        <Skeleton className="h-9 w-24 rounded-[10px]" />
        <Skeleton className="h-9 w-28 rounded-[10px]" />
        <Skeleton className="h-9 flex-1 min-w-[180px] rounded-[10px]" />
        <Skeleton className="h-9 w-24 rounded-[10px]" />
        <Skeleton className="h-9 w-20 rounded-[10px]" />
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
      <Skeleton className="h-8 w-32 rounded-xl" />
      <div className="h-[52px] w-full rounded-2xl bg-surface border border-separator px-3.5 py-2 flex items-center gap-3">
        <Skeleton className="w-5 h-5 rounded-full shrink-0" />
        <Skeleton className="h-4 w-56 max-w-2/3 rounded" />
      </div>
      <SectionSkeleton headingWidth="w-32" className="mt-1">
        <PosterGridSkeleton
          count={12}
          cols="grid-cols-2 sm:grid-cols-4 lg:grid-cols-6"
        />
      </SectionSkeleton>
    </div>
  )
}

function StatsSkeleton() {
  return (
    <div className="w-full max-w-6xl flex flex-col gap-7">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <Skeleton className="h-8 w-40 rounded-xl" />
        <Skeleton className="h-9 w-48 rounded-[10px]" />
      </header>

      <section className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="rounded-2xl bg-surface border border-separator px-4 py-3 flex flex-col gap-1">
            <Skeleton className="h-3 w-20 rounded" />
            <Skeleton className="h-6 w-14 rounded-lg" />
          </div>
        ))}
      </section>

      <SectionSkeleton headingWidth="w-28">
        <div className="rounded-2xl bg-surface border border-separator p-4 flex flex-col gap-4">
          <Skeleton className="h-2.5 w-full rounded-full" />
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-9 rounded-xl" />
            ))}
          </div>
        </div>
      </SectionSkeleton>

      <SectionSkeleton headingWidth="w-36">
        <InsetRowsSkeleton rows={4} />
      </SectionSkeleton>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SectionSkeleton headingWidth="w-24">
          <InsetRowsSkeleton rows={5} />
        </SectionSkeleton>
        <SectionSkeleton headingWidth="w-28">
          <InsetRowsSkeleton rows={4} />
        </SectionSkeleton>
      </div>
    </div>
  )
}

function DetailSkeleton() {
  return (
    <div className="w-full max-w-6xl flex flex-col gap-6">
      <div className="flex md:hidden items-center justify-between -mt-1">
        <Skeleton className="w-9 h-9 rounded-full" />
        <Skeleton className="w-9 h-9 rounded-full" />
      </div>
      <Skeleton className="hidden md:block h-5 w-24 rounded-lg" />

      <header className="flex flex-col gap-4">
        <div className="flex items-start sm:items-center gap-4 sm:gap-6">
          <Skeleton className="w-24 sm:w-44 shrink-0 aspect-[3/4] rounded-2xl" />
          <div className="flex-1 min-w-0 flex flex-col gap-2 sm:gap-2.5">
            <div className="flex items-center gap-2">
              <Skeleton className="h-5 w-20 rounded-md" />
              <Skeleton className="h-4 w-32 rounded" />
            </div>
            <Skeleton className="h-8 sm:h-10 w-3/4 rounded-xl" />
            <Skeleton className="h-4 w-44 max-w-full rounded" />
            <div className="hidden sm:flex gap-2.5 pt-1">
              <Skeleton className="h-9 w-32 rounded-xl" />
              <Skeleton className="h-9 w-28 rounded-xl" />
            </div>
          </div>
        </div>
        <div className="flex sm:hidden gap-2">
          <Skeleton className="h-9 flex-1 rounded-xl" />
          <Skeleton className="h-9 w-28 rounded-xl" />
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        <div className="lg:col-span-8 flex flex-col gap-7">
          <SectionSkeleton headingWidth="w-28">
            <InsetRowsSkeleton rows={2} />
          </SectionSkeleton>
          <SectionSkeleton headingWidth="w-32">
            <div className="rounded-2xl bg-surface border border-separator p-4 h-40 flex flex-col gap-3">
              <Skeleton className="h-3 w-full rounded" />
              <Skeleton className="h-3 w-11/12 rounded" />
              <Skeleton className="h-3 w-2/3 rounded" />
            </div>
          </SectionSkeleton>
        </div>
        <div className="lg:col-span-4 flex flex-col gap-7">
          <SectionSkeleton headingWidth="w-24">
            <Skeleton className="rounded-2xl h-14" />
          </SectionSkeleton>
          <SectionSkeleton headingWidth="w-28">
            <InsetRowsSkeleton rows={4} />
          </SectionSkeleton>
        </div>
      </div>
    </div>
  )
}

function SettingsSkeleton() {
  return (
    <div className="w-full max-w-2xl flex flex-col gap-6">
      <Skeleton className="h-8 w-32 rounded-xl" />
      <SectionSkeleton headingWidth="w-20">
        <div className="rounded-2xl bg-surface border border-separator p-4 flex flex-col gap-4">
          <div className="flex items-center gap-4">
            <Skeleton className="w-14 h-14 rounded-full shrink-0" />
            <Skeleton className="h-9 w-32 rounded-xl" />
          </div>
          <div className="flex items-end gap-2">
            <div className="flex-1 flex flex-col gap-1.5">
              <Skeleton className="h-3 w-28 rounded" />
              <Skeleton className="h-11 w-full rounded-xl" />
            </div>
            <Skeleton className="h-[42px] w-24 rounded-xl shrink-0" />
          </div>
        </div>
      </SectionSkeleton>
      <SectionSkeleton headingWidth="w-20">
        <InsetRowsSkeleton rows={3} />
      </SectionSkeleton>
      <SectionSkeleton headingWidth="w-24">
        <InsetRowsSkeleton rows={2} />
      </SectionSkeleton>
      <SectionSkeleton headingWidth="w-28">
        <InsetRowsSkeleton rows={3} />
      </SectionSkeleton>
      <SectionSkeleton headingWidth="w-32">
        <InsetRowsSkeleton rows={4} />
      </SectionSkeleton>
      <InsetRowsSkeleton rows={1} />
    </div>
  )
}

function ImportSkeleton() {
  return (
    <div className="w-full max-w-5xl flex flex-col gap-6">
      <div className="md:hidden rounded-2xl bg-surface border border-separator p-8 text-center flex flex-col items-center gap-3">
        <Skeleton className="w-12 h-12 rounded-2xl" />
        <Skeleton className="h-6 w-48 max-w-full rounded-lg" />
        <Skeleton className="h-4 w-64 max-w-full rounded" />
        <Skeleton className="h-4 w-52 max-w-full rounded" />
        <Skeleton className="h-4 w-24 rounded mt-1" />
      </div>

      <div className="hidden md:flex flex-col gap-6">
        <header className="flex flex-col gap-3">
          <Skeleton className="h-5 w-24 rounded-lg" />
          <div className="flex items-end justify-between gap-3">
            <div className="flex-1 flex flex-col gap-2">
              <Skeleton className="h-8 w-72 max-w-full rounded-xl" />
              <Skeleton className="h-4 w-full max-w-xl rounded" />
              <Skeleton className="h-4 w-2/3 max-w-lg rounded" />
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Skeleton className="h-9 w-36 rounded-xl" />
              <Skeleton className="h-9 w-28 rounded-xl" />
            </div>
          </div>
        </header>
        <div className="rounded-2xl bg-surface border border-separator p-12 text-center flex flex-col items-center gap-3">
          <Skeleton className="w-12 h-12 rounded-2xl" />
          <Skeleton className="h-6 w-52 rounded-lg" />
          <Skeleton className="h-4 w-full max-w-md rounded" />
          <Skeleton className="h-4 w-2/3 max-w-sm rounded" />
        </div>
      </div>
    </div>
  )
}

function GenericSkeleton() {
  return (
    <div className="w-full max-w-6xl flex flex-col gap-6">
      <Skeleton className="h-8 w-44 rounded-xl" />
      <InsetRowsSkeleton rows={4} />
      <PosterGridSkeleton count={4} cols="grid-cols-2 sm:grid-cols-4" />
    </div>
  )
}
