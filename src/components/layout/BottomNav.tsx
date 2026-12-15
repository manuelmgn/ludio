"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { BarChart3, Home, Library, Search, Settings, type LucideIcon } from "lucide-react"
import { useLanguage } from "@/contexts/LanguageContext"
import { cn } from "@/components/ui/GlassPanel"
import { NavLinkHint } from "@/components/layout/NavLinkHint"

/** Mobile dock (iOS 26 / Apple Music): Liquid Glass pill with sliding glass lens + detached search orb. */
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
  const activeIndex = tabs.findIndex(({ href }) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href)
  )
  const searchActive = pathname.startsWith("/search")

  return (
    <nav
      aria-label={t("nav_mobile_aria")}
      style={{ viewTransitionName: "site-bottom-nav" }}
      className="md:hidden fixed inset-x-0 bottom-0 z-50 px-3 pt-4 pb-[calc(env(safe-area-inset-bottom,0px)+10px)] pointer-events-none"
    >
      {/* Subtle floor scrim so glass stays crisp over scrolling content */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-28 -z-10 bg-gradient-to-t from-background/85 via-background/30 to-transparent pointer-events-none"
      />

      <div className="mx-auto max-w-md flex items-center gap-2.5 pointer-events-auto">
        <div className="liquid-glass-pill flex-1 h-[58px] rounded-full p-1 relative">
          {/* Spring-sliding active Liquid Glass lens */}
          <div
            aria-hidden="true"
            style={{
              width: "calc((100% - 8px) / 4)",
              transform: `translate3d(${Math.max(0, activeIndex) * 100}%, 0, 0)`,
              transition:
                "transform 340ms cubic-bezier(0.32, 1.18, 0.52, 1), opacity 180ms ease",
            }}
            className={cn(
              "liquid-glass-lens pointer-events-none absolute top-1 bottom-1 left-1 rounded-full",
              activeIndex === -1 ? "opacity-0 scale-90" : "opacity-100 scale-100"
            )}
          />

          <ul className="relative z-10 h-full grid grid-cols-4">
            {tabs.map(({ href, label, icon: Icon }, idx) => {
              const active = idx === activeIndex
              return (
                <li key={href} className="min-w-0">
                  <Link
                    href={href}
                    prefetch
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "relative h-full flex flex-col items-center justify-center gap-0.5 rounded-full text-[10px] font-semibold transition-colors duration-200 active:scale-95",
                      active ? "text-white" : "text-white/65"
                    )}
                  >
                    <Icon
                      className={cn("w-5 h-5 transition-colors", active && "text-primary-text")}
                      aria-hidden="true"
                    />
                    <span className="truncate max-w-full px-1">{label}</span>
                    <NavLinkHint className="absolute top-1.5 right-3" />
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>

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
            "liquid-glass-pill relative shrink-0 w-[58px] h-[58px] rounded-full flex items-center justify-center transition-transform duration-150 active:scale-95",
            searchActive ? "liquid-glass-accent text-white" : "text-white/90"
          )}
        >
          <Search className="w-5 h-5" aria-hidden="true" />
          <NavLinkHint className="absolute top-3 right-3" />
        </Link>
      </div>
    </nav>
  )
}
