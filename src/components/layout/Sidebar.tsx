"use client"

import Link from "next/link"
import { usePathname, useSearchParams } from "next/navigation"
import { BarChart3, Compass, Home, Library, Settings, type LucideIcon } from "lucide-react"
import { useLanguage } from "@/contexts/LanguageContext"
import { BrandLogo } from "@/components/ui/BrandLogo"
import { Avatar } from "@/components/ui/Avatar"
import { cn } from "@/components/ui/GlassPanel"
import { NavLinkHint } from "@/components/layout/NavLinkHint"
import { SidebarSearch } from "@/components/layout/SidebarSearch"
import { LIBRARY_STATUS_META, STATUS_ORDER } from "@/lib/game-utils"
import type { LibraryCounts } from "@/lib/queries/library-counts"

interface SidebarProps {
  user: { name: string; avatarUrl: string | null }
  counts: LibraryCounts
}

const ITEM =
  "relative flex items-center gap-2.5 rounded-[10px] px-2.5 min-h-[34px] text-[13px] font-medium transition-colors"

function NavItem({
  href,
  label,
  icon: Icon,
  active,
  count,
}: {
  href: string
  label: string
  icon: LucideIcon
  active: boolean
  count?: number
}) {
  return (
    <Link
      href={href}
      prefetch
      aria-current={active ? "page" : undefined}
      className={cn(ITEM, active ? "bg-primary-tint text-primary-text" : "text-muted hover:text-foreground hover:bg-fill-tertiary")}
    >
      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
      <span className="flex-1 truncate">{label}</span>
      {count !== undefined && <span className="font-mono text-[11px] text-label-tertiary tabular-nums">{count}</span>}
      <NavLinkHint className="absolute top-1.5 right-1.5" />
    </Link>
  )
}

/** Desktop navigation (Sidebar C): logo, instant search, main nav, state quick-filters, settings + profile. */
export function Sidebar({ user, counts }: SidebarProps) {
  const pathname = usePathname()
  const activeStatus = useSearchParams().get("status")?.toUpperCase() ?? null
  const { t } = useLanguage()

  if (pathname === "/login" || pathname === "/register" || pathname === "/offline") {
    return null
  }

  const onLibrary = pathname.startsWith("/library")
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href))
  const visibleStatuses = STATUS_ORDER.filter((status) => (counts.byStatus[status] ?? 0) > 0)

  return (
    <aside
      style={{ viewTransitionName: "site-header" }}
      className="hidden md:flex fixed inset-y-0 left-0 z-40 w-60 flex-col gap-4 bg-surface-grouped border-r border-separator px-3 pt-[max(1rem,env(safe-area-inset-top,0px))] pb-3"
    >
      <Link href="/" className="group px-1.5 self-start" aria-label="Dex">
        <BrandLogo size="sm" interactive />
      </Link>

      <SidebarSearch />

      <nav aria-label={t("nav_main_aria")} className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-4">
        <div className="flex flex-col gap-0.5">
          <NavItem href="/" label={t("home")} icon={Home} active={isActive("/")} />
          <NavItem href="/library" label={t("library")} icon={Library} active={onLibrary && !activeStatus} count={counts.total} />
          <NavItem href="/explore" label={t("explore")} icon={Compass} active={isActive("/explore")} />
          <NavItem href="/stats" label={t("nav_stats")} icon={BarChart3} active={isActive("/stats")} />
        </div>

        {visibleStatuses.length > 0 && (
          <div className="flex flex-col gap-0.5">
            <p className="px-2.5 pb-1 font-status text-[10px] font-medium uppercase tracking-[0.08em] text-muted/70">
              {t("nav_states")}
            </p>
            {visibleStatuses.map((status) => {
              const meta = LIBRARY_STATUS_META[status]
              const active = onLibrary && activeStatus === status
              return (
                <Link
                  key={status}
                  href={`/library?status=${status}`}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    ITEM,
                    meta.parent && (counts.byStatus[meta.parent] ?? 0) > 0 && "pl-6 text-[12px]",
                    active ? "bg-fill-secondary text-foreground" : "text-muted hover:text-foreground hover:bg-fill-tertiary"
                  )}
                >
                  <span className={cn("w-2 h-2 rounded-full shrink-0", meta.dot)} aria-hidden="true" />
                  <span className="flex-1 truncate">{t(meta.i18nKey)}</span>
                  <span className="font-mono text-[11px] text-label-tertiary tabular-nums">{counts.byStatus[status]}</span>
                </Link>
              )
            })}
          </div>
        )}
      </nav>

      <div className="flex flex-col gap-1 border-t border-separator pt-3">
        <NavItem href="/settings" label={t("settings")} icon={Settings} active={isActive("/settings")} />
        <div className="flex items-center gap-2.5 px-2.5 py-1.5">
          <Avatar name={user.name} src={user.avatarUrl} size={28} />
          <span className="text-[13px] font-medium truncate">{user.name}</span>
        </div>
      </div>
    </aside>
  )
}
