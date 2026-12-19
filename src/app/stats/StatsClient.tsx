"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import type { PlaythroughStatus } from "@generated/prisma/enums"
import { useLanguage } from "@/contexts/LanguageContext"
import {
  LIBRARY_STATUS_META,
  STATUS_ORDER,
  computeAverageRating,
  computeDurationDays,
  extractYear,
  formatCurrency,
  formatDisplayDate,
  getEffectiveStatus,
  getPlaythroughPlayedYears,
  getShortPlatformName,
  playthroughCost,
  playthroughSaleAmount,
} from "@/lib/game-utils"
import { SectionHeader } from "@/components/ui/SectionHeader"
import { InsetList } from "@/components/ui/InsetList"
import { SegmentedControl } from "@/components/ui/SegmentedControl"
import { cn } from "@/components/ui/GlassPanel"

export interface StatsPlaythrough {
  id: string
  status: PlaythroughStatus
  platform: string
  startDate: string | null
  endDate: string | null
  rating: number | null
  purchasePrice: number | null
  purchaseSharePercent?: number | null
  purchaseDate: string | null
  purchaseStoreName: string | null
  salePrice: number | null
  saleSharePercent?: number | null
  saleDate: string | null
  extraExpenses: number[]
  includedInPlan: boolean
  updatedAt: string
}

export interface StatsEntry {
  id: string
  legacyRating: number | null
  createdAt: string
  game: { id: string; title: string }
  playthroughs: StatsPlaythrough[]
}

function extractYearFromPlaythrough(p: StatsPlaythrough): string[] {
  const years = new Set<string>()
  for (const y of getPlaythroughPlayedYears(p)) {
    years.add(String(y))
  }
  for (const d of [p.purchaseDate, p.saleDate]) {
    const y = extractYear(d)
    if (y != null) years.add(String(y))
  }
  years.add(String(new Date(p.updatedAt).getFullYear()))
  return Array.from(years)
}

export function StatsClient({ entries }: { entries: StatsEntry[] }) {
  const { language, t } = useLanguage()
  const [period, setPeriod] = useState<string>("ALL")

  const availableYears = useMemo(() => {
    const set = new Set<string>()
    set.add(String(new Date().getFullYear()))
    for (const e of entries) {
      set.add(String(new Date(e.createdAt).getFullYear()))
      for (const p of e.playthroughs) {
        extractYearFromPlaythrough(p).forEach((y) => set.add(y))
      }
    }
    return Array.from(set)
      .sort((a, b) => Number(b) - Number(a))
      .slice(0, 3)
  }, [entries])

  const periodOptions = useMemo(
    () => [
      { value: "ALL", label: t("stats_period_all") },
      ...availableYears.map((y) => ({ value: y, label: y })),
    ],
    [availableYears, t]
  )

  const filtered = useMemo(() => {
    if (period === "ALL") return entries
    return entries.filter((e) => {
      if (e.playthroughs.length === 0) {
        return String(new Date(e.createdAt).getFullYear()) === period
      }
      return e.playthroughs.some((p) => extractYearFromPlaythrough(p).includes(period))
    })
  }, [entries, period])

  const stats = useMemo(() => {
    const statusCounts = Object.fromEntries(STATUS_ORDER.map((s) => [s, 0])) as Record<
      (typeof STATUS_ORDER)[number],
      number
    >
    const ratedGames: number[] = []
    const durations: {
      gameId: string
      title: string
      platform: string
      days: number
      startDate: string
      endDate: string
    }[] = []

    let invested = 0
    let recovered = 0
    let paidCount = 0
    let inPlanCount = 0
    const storeTotals = new Map<string, number>()

    for (const entry of filtered) {
      const st = getEffectiveStatus(entry.playthroughs)
      statusCounts[st]++

      const avg = computeAverageRating(entry.playthroughs, entry.legacyRating)
      if (avg !== null) ratedGames.push(avg)

      for (const p of entry.playthroughs) {
        const matchesPeriod =
          period === "ALL" || extractYearFromPlaythrough(p).includes(period)
        if (!matchesPeriod) continue

        if ((p.status === "COMPLETED" || p.status === "INFINITE") && p.startDate && p.endDate) {
          const days = computeDurationDays(p.startDate, p.endDate)
          if (days !== null) {
            durations.push({
              gameId: entry.game.id,
              title: entry.game.title,
              platform: p.platform,
              days,
              startDate: p.startDate,
              endDate: p.endDate,
            })
          }
        }

        if (p.includedInPlan) {
          inPlanCount++
        }
        const cost = playthroughCost(p)
        if (cost != null) {
          invested += cost
          paidCount++
          const store = p.purchaseStoreName || t("stats_store_other")
          storeTotals.set(store, (storeTotals.get(store) ?? 0) + cost)
        }
        if (!p.includedInPlan) {
          const sale = playthroughSaleAmount(p)
          if (sale != null) {
            recovered += sale
          }
        }
      }
    }

    const totalGames = filtered.length
    const completedTotal = statusCounts.COMPLETED + statusCounts.INFINITE
    const completedPct = totalGames > 0 ? Math.round((completedTotal / totalGames) * 100) : 0
    const avgDays =
      durations.length > 0
        ? Math.round(durations.reduce((a, b) => a + b.days, 0) / durations.length)
        : null
    const avgRating =
      ratedGames.length > 0
        ? (ratedGames.reduce((a, b) => a + b, 0) / ratedGames.length).toFixed(1).replace(".", ",")
        : "—"

    const sortedDurations = [...durations].sort((a, b) => b.days - a.days)
    const fastest =
      durations.length > 0
        ? durations.reduce((min, cur) => (cur.days < min.days ? cur : min), durations[0])
        : null
    const longest = sortedDurations[0] ?? null
    const maxDays = longest?.days ?? 1

    const storeRows = Array.from(storeTotals.entries())
      .map(([name, total]) => ({ name, total }))
      .sort((a, b) => b.total - a.total)
    const maxStore = storeRows[0]?.total ?? 1

    return {
      totalGames,
      completedPct,
      avgDays,
      avgRating,
      statusCounts,
      durations: sortedDurations.slice(0, 8),
      fastest,
      longest,
      maxDays,
      invested,
      recovered,
      netBalance: recovered - invested,
      avgPrice: paidCount > 0 ? invested / paidCount : null,
      inPlanCount,
      storeRows,
      maxStore,
      hasEconomy: invested > 0 || recovered > 0 || inPlanCount > 0,
    }
  }, [filtered, period, t])

  return (
    <div className="flex flex-col gap-7">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
          {t("stats_title")}
        </h1>
        <SegmentedControl
          size="sm"
          ariaLabel={t("stats_title")}
          value={period}
          onChange={setPeriod}
          options={periodOptions}
          className="self-start sm:self-auto"
        />
      </header>

      {/* 4-metric calm strip */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
        {[
          { label: t("stats_games"), value: stats.totalGames },
          { label: t("stats_completed_pct"), value: `${stats.completedPct}%` },
          { label: t("stats_avg_days"), value: stats.avgDays !== null ? `${stats.avgDays} d` : "—" },
          { label: t("stats_avg_rating"), value: stats.avgRating },
        ].map((m) => (
          <div
            key={m.label}
            className="rounded-2xl bg-surface border border-separator px-4 py-3 flex flex-col gap-1"
          >
            <span className="text-[11px] font-medium text-muted truncate">{m.label}</span>
            <span className="font-mono text-xl font-medium text-foreground tabular-nums">
              {m.value}
            </span>
          </div>
        ))}
      </section>

      {/* Status Distribution */}
      <section>
        <SectionHeader>{t("stats_by_status")}</SectionHeader>
        <div className="rounded-2xl bg-surface border border-separator p-4 flex flex-col gap-4">
          <div className="h-2.5 w-full rounded-full bg-fill-tertiary overflow-hidden flex gap-0.5">
            {STATUS_ORDER.map((status) => {
              const count = stats.statusCounts[status]
              if (count === 0 || stats.totalGames === 0) return null
              const pct = (count / stats.totalGames) * 100
              return (
                <div
                  key={status}
                  style={{
                    width: `${pct}%`,
                    backgroundColor: LIBRARY_STATUS_META[status].color,
                  }}
                  title={`${t(LIBRARY_STATUS_META[status].i18nKey)}: ${count}`}
                />
              )
            })}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {STATUS_ORDER.map((status) => {
              const meta = LIBRARY_STATUS_META[status]
              const count = stats.statusCounts[status]
              return (
                <Link
                  key={status}
                  href={`/library?status=${status}`}
                  className="flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 hover:bg-fill-tertiary transition-colors"
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <span className={cn("w-2 h-2 rounded-full shrink-0", meta.dot)} aria-hidden="true" />
                    <span className="text-xs text-foreground truncate">{t(meta.i18nKey)}</span>
                  </span>
                  <span className="font-mono text-xs text-muted tabular-nums">{count}</span>
                </Link>
              )
            })}
          </div>
        </div>
      </section>

      {/* Duration in days */}
      <section>
        <SectionHeader>{t("stats_duration_title")}</SectionHeader>
        {stats.durations.length > 0 ? (
          <div className="flex flex-col gap-3">
            {stats.fastest && stats.longest && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  { label: t("stats_fastest"), item: stats.fastest },
                  { label: t("stats_longest"), item: stats.longest },
                ].map(({ label, item }) => (
                  <Link
                    key={label}
                    href={`/games/${item.gameId}`}
                    transitionTypes={["nav-forward"]}
                    className="rounded-2xl bg-surface border border-separator p-4 hover:bg-surface-elevated transition-colors flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <span className="font-status text-[10px] uppercase tracking-[0.08em] text-muted">
                        {label}
                      </span>
                      <p className="font-display font-semibold text-sm text-foreground truncate mt-0.5">
                        {item.title}
                      </p>
                      <p className="font-mono text-[11px] text-label-tertiary mt-0.5">
                        {getShortPlatformName(item.platform)} · {formatDisplayDate(item.startDate, true)} →{" "}
                        {formatDisplayDate(item.endDate, true)}
                      </p>
                    </div>
                    <span className="font-mono text-lg font-medium text-primary-text tabular-nums shrink-0">
                      {item.days} d
                    </span>
                  </Link>
                ))}
              </div>
            )}

            <InsetList>
              {stats.durations.map((d) => (
                <Link
                  key={`${d.gameId}-${d.startDate}-${d.endDate}`}
                  href={`/games/${d.gameId}`}
                  transitionTypes={["nav-forward"]}
                  className="flex flex-col gap-1.5 px-4 py-3 hover:bg-fill-tertiary transition-colors"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-display font-semibold text-sm truncate">{d.title}</span>
                    <span className="font-mono text-xs text-muted tabular-nums shrink-0">
                      {d.days} d
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-fill-tertiary overflow-hidden">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${Math.max(6, (d.days / stats.maxDays) * 100)}%` }}
                    />
                  </div>
                </Link>
              ))}
            </InsetList>
          </div>
        ) : (
          <div className="rounded-2xl bg-surface border border-separator p-5 text-sm text-muted">
            {t("stats_no_duration")}
          </div>
        )}
      </section>

      {/* General Economy & By Store */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div>
          <SectionHeader>{t("stats_economy_title")}</SectionHeader>
          {stats.hasEconomy ? (
            <InsetList>
              {[
                { label: t("stats_invested"), value: formatCurrency(stats.invested, language) },
                { label: t("stats_recovered"), value: formatCurrency(stats.recovered, language) },
                {
                  label: t("stats_net_balance"),
                  value: formatCurrency(stats.netBalance, language),
                  tone: stats.netBalance >= 0 ? "text-[#6ce58b]" : "text-foreground",
                },
                {
                  label: t("stats_avg_price"),
                  value: stats.avgPrice !== null ? formatCurrency(stats.avgPrice, language) : "—",
                },
                { label: t("stats_in_plan"), value: stats.inPlanCount },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between px-4 py-3 min-h-[44px]">
                  <span className="text-sm text-muted">{row.label}</span>
                  <span className={cn("font-mono text-sm font-medium tabular-nums", row.tone)}>
                    {row.value}
                  </span>
                </div>
              ))}
            </InsetList>
          ) : (
            <div className="rounded-2xl bg-surface border border-separator p-5 text-sm text-muted">
              {t("stats_no_economy")}
            </div>
          )}
        </div>

        {stats.storeRows.length > 0 && (
          <div>
            <SectionHeader>{t("stats_by_store")}</SectionHeader>
            <InsetList>
              {stats.storeRows.map((store) => (
                <div key={store.name} className="flex flex-col gap-1.5 px-4 py-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-medium truncate">{store.name}</span>
                    <span className="font-mono text-sm text-muted tabular-nums">
                      {formatCurrency(store.total, language)}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-fill-tertiary overflow-hidden">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${Math.max(8, (store.total / stats.maxStore) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </InsetList>
          </div>
        )}
      </section>
    </div>
  )
}
