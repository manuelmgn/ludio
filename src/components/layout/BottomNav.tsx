"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { BarChart3, Home, Library, Search, Settings, type LucideIcon } from "lucide-react"
import { useLanguage } from "@/contexts/LanguageContext"
import { cn } from "@/components/ui/GlassPanel"
import { NavLinkHint } from "@/components/layout/NavLinkHint"

/** Mobile dock: clean 4-tab pill + detached circular search button. */
export function BottomNav() {
  const pathname = usePathname()
  const { t } = useLanguage()

  if (pathname === "/login" || pathname === "/register" || pathname === "/offline") {
    return null
  }

  const tabs: { href: string; label: string; icon: LucideIcon }[] = [
    { href: "/", label: t("home"), icon: Home },
    { href: "/library", label: t("nav_library_short"), icon: Library },
    { href: "/stats", label: t("nav_stats_short"), icon: BarChart3 },
    { href: "/settings", label: t("settings"), icon: Settings },
  ]
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href))
  const searchActive = pathname.startsWith("/search") || pathname.startsWith("/explore")

  return (
    <nav
      aria-label={t("nav_mobile_aria")}
      style={{ viewTransitionName: "site-bottom-nav" }}
      className="md:hidden fixed inset-x-0 bottom-0 z-50 px-3 pb-[max(1.25rem,calc(env(safe-area-inset-bottom,0px)+12px))] pointer-events-none"
    >
      <div className="mx-auto max-w-md flex items-center gap-2.5 pointer-events-auto">
        <ul className="liquid-glass-pill flex-1 h-[58px] rounded-full p-1 grid grid-cols-4 gap-0.5">
          {tabs.map(({ href, label, icon: Icon }) => {
            const active = isActive(href)
            return (
              <li key={href} className="min-w-0">
                <Link
                  href={href}
                  prefetch
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative h-full flex flex-col items-center justify-center gap-0.5 rounded-full text-[10px] font-semibold transition-colors",
                    active ? "bg-white/[0.11] text-primary-text" : "text-muted"
                  )}
                >
                  <Icon className="w-5 h-5" aria-hidden="true" />
                  <span className="truncate max-w-full px-1">{label}</span>
                  <NavLinkHint className="absolute top-1.5 right-3" />
                </Link>
              </li>
            )
          })}
        </ul>
        <Link
          href="/search"
          prefetch
          aria-label={t("search")}
          aria-current={searchActive ? "page" : undefined}
          onClick={() => {
            if (searchActive) {
              document.getElementById("dex-search-input")?.focus()
            }
          }}
          className={cn(
            "liquid-glass-pill relative shrink-0 w-[58px] h-[58px] rounded-full flex items-center justify-center transition-colors",
            searchActive ? "!bg-primary-tint !border-primary-border text-primary-text" : "text-foreground"
          )}
        >
          <Search className="w-5 h-5" aria-hidden="true" />
          <NavLinkHint className="absolute top-3 right-3" />
        </Link>
      </div>
    </nav>
  )
}
