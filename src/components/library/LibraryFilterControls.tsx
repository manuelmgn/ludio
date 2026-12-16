"use client"

import { useMemo } from "react"
import { ArrowUpDown, Heart, Layers, LayoutGrid, List, RotateCcw } from "lucide-react"
import type { OwnershipStatus } from "@generated/prisma/enums"
import { useLanguage } from "@/contexts/LanguageContext"
import {
  LIBRARY_STATUS_META,
  OWNERSHIP_I18N_KEY,
  STATUS_ORDER,
  sortAlphabetically,
  type LibraryStatusKey,
} from "@/lib/game-utils"
import {
  ALL,
  ANY_PLAN,
  type DefaultLibraryView,
  type GroupByOption,
  type SortOption,
} from "@/lib/library-filter"
import { FilterDropdown, type FilterOption } from "@/components/ui/FilterDropdown"
import { SegmentedControl } from "@/components/ui/SegmentedControl"
import { cn } from "@/components/ui/GlassPanel"

export type LibraryFilterSection = "primary" | "extra" | "display" | "viewMode"

export interface LibraryFilterOptionLists {
  platforms: string[]
  stores: string[]
  plans: string[]
  hasAnyPlan: boolean
  ownerships: OwnershipStatus[]
}

export interface LibraryFilterControlsProps {
  value: DefaultLibraryView
  onChange: (patch: Partial<DefaultLibraryView>) => void
  options: LibraryFilterOptionLists
  sections?: readonly LibraryFilterSection[]
  showReset?: boolean
  onReset?: () => void
  resetLabel?: string
  resetAlignRight?: boolean
}

const ALL_SECTIONS: readonly LibraryFilterSection[] = [
  "primary",
  "extra",
  "display",
  "viewMode",
]

function withSelectedOption(items: string[], selected: string): string[] {
  if (selected === ALL || selected === ANY_PLAN || items.includes(selected)) {
    return items
  }
  return sortAlphabetically([...items, selected])
}

/**
 * Shared library filter, grouping, sorting, and view-mode controls.
 * Reused across the Library page (desktop toolbar, desktop tray, mobile drawer)
 * and the Settings default-library-view editor so options never drift.
 */
export function LibraryFilterControls({
  value,
  onChange,
  options,
  sections = ALL_SECTIONS,
  showReset = false,
  onReset,
  resetLabel,
  resetAlignRight = false,
}: LibraryFilterControlsProps) {
  const { t } = useLanguage()

  const statusOptions = useMemo<FilterOption<LibraryStatusKey | typeof ALL>[]>(
    () => [
      { value: ALL, label: t("filter_all") },
      ...STATUS_ORDER.map((s) => ({
        value: s,
        label: t(LIBRARY_STATUS_META[s].i18nKey),
        dot: LIBRARY_STATUS_META[s].dot,
        sub: Boolean(LIBRARY_STATUS_META[s].parent),
      })),
    ],
    [t]
  )

  const platformOptions = useMemo<FilterOption[]>(() => {
    const platforms = withSelectedOption(options.platforms, value.platform)
    return [
      { value: ALL, label: t("filter_all_platforms") },
      ...platforms.map((p) => ({ value: p, label: p })),
    ]
  }, [options.platforms, value.platform, t])

  const storeOptions = useMemo<FilterOption[]>(() => {
    const stores = withSelectedOption(options.stores, value.store)
    return [
      { value: ALL, label: t("filter_all_stores") },
      ...stores.map((s) => ({ value: s, label: s })),
    ]
  }, [options.stores, value.store, t])

  const planOptions = useMemo<FilterOption[]>(() => {
    const plans = withSelectedOption(options.plans, value.plan)
    const includeAnyPlan = options.hasAnyPlan || value.plan === ANY_PLAN
    return [
      { value: ALL, label: t("filter_all_plans") },
      ...(includeAnyPlan ? [{ value: ANY_PLAN, label: t("filter_any_plan") }] : []),
      ...plans.map((p) => ({ value: p, label: p })),
    ]
  }, [options.plans, options.hasAnyPlan, value.plan, t])

  const ownershipOptions = useMemo<FilterOption<OwnershipStatus | typeof ALL>[]>(() => {
    const ownerships =
      value.ownership !== ALL && !options.ownerships.includes(value.ownership)
        ? [...options.ownerships, value.ownership]
        : options.ownerships
    return [
      { value: ALL, label: t("filter_all_ownership") },
      ...ownerships.map((o) => ({ value: o, label: t(OWNERSHIP_I18N_KEY[o]) })),
    ]
  }, [options.ownerships, value.ownership, t])

  const sortOptions = useMemo<FilterOption<SortOption>[]>(
    () => [
      { value: "updated_desc", label: t("sort_updated_desc") },
      { value: "title_asc", label: t("sort_title") },
      { value: "title_desc", label: t("sort_title_desc") },
      { value: "rating_desc", label: t("sort_rating") },
      { value: "igdb_desc", label: t("sort_igdb_rating") },
      { value: "release_desc", label: t("sort_year_desc") },
      { value: "release_asc", label: t("sort_year_asc") },
      { value: "price_desc", label: t("sort_price_desc") },
      { value: "price_asc", label: t("sort_price_asc") },
    ],
    [t]
  )

  const groupOptions = useMemo<FilterOption<GroupByOption>[]>(
    () => [
      { value: "none", label: t("group_none") },
      { value: "my_rating", label: t("group_my_rating") },
      { value: "igdb_rating", label: t("group_igdb_rating") },
      { value: "platform", label: t("platform_label") },
      { value: "year_played", label: t("group_year_played") },
    ],
    [t]
  )

  const hasSection = (section: LibraryFilterSection) => sections.includes(section)

  return (
    <>
      {hasSection("primary") && (
        <>
          <FilterDropdown
            label={t("filter_status")}
            value={value.status}
            allValue={ALL}
            options={statusOptions}
            onChange={(status) => onChange({ status })}
          />
          <button
            type="button"
            onClick={() => onChange({ favoritesOnly: !value.favoritesOnly })}
            aria-pressed={value.favoritesOnly}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-[10px] px-3 min-h-[36px] text-[13px] font-semibold cursor-pointer transition-colors",
              value.favoritesOnly
                ? "bg-danger/15 text-[#ff7d75]"
                : "bg-fill-tertiary text-foreground hover:bg-fill-secondary"
            )}
          >
            <Heart
              className={cn("w-3.5 h-3.5", value.favoritesOnly && "fill-current")}
              aria-hidden="true"
            />
            <span>{t("favorites")}</span>
          </button>
        </>
      )}

      {hasSection("extra") && (
        <>
          {platformOptions.length > 1 && (
            <FilterDropdown
              label={t("platform_label")}
              value={value.platform}
              allValue={ALL}
              options={platformOptions}
              onChange={(platform) => onChange({ platform })}
            />
          )}
          {storeOptions.length > 1 && (
            <FilterDropdown
              label={t("store_label")}
              value={value.store}
              allValue={ALL}
              options={storeOptions}
              onChange={(store) => onChange({ store })}
            />
          )}
          {planOptions.length > 1 && (
            <FilterDropdown
              label={t("filter_plan")}
              value={value.plan}
              allValue={ALL}
              options={planOptions}
              onChange={(plan) => onChange({ plan })}
            />
          )}
          {ownershipOptions.length > 1 && (
            <FilterDropdown
              label={t("ownership_label")}
              value={value.ownership}
              allValue={ALL}
              options={ownershipOptions}
              onChange={(ownership) => onChange({ ownership })}
            />
          )}
          <button
            type="button"
            onClick={() => onChange({ onlyWithPrice: !value.onlyWithPrice })}
            aria-pressed={value.onlyWithPrice}
            className={cn(
              "inline-flex items-center rounded-[10px] px-3 min-h-[36px] text-[13px] font-semibold cursor-pointer transition-colors",
              value.onlyWithPrice
                ? "bg-primary-tint text-primary-text"
                : "bg-fill-tertiary text-foreground hover:bg-fill-secondary"
            )}
          >
            {t("filter_only_with_price")}
          </button>
        </>
      )}

      {hasSection("display") && (
        <>
          <FilterDropdown
            label={t("group_label")}
            value={value.groupBy}
            allValue="none"
            options={groupOptions}
            icon={<Layers className="w-3.5 h-3.5 opacity-80" aria-hidden="true" />}
            onChange={(groupBy) => onChange({ groupBy })}
          />
          <FilterDropdown
            label={t("sort_label")}
            value={value.sortBy}
            options={sortOptions}
            icon={<ArrowUpDown className="w-3.5 h-3.5 opacity-80" aria-hidden="true" />}
            onChange={(sortBy) => onChange({ sortBy })}
          />
        </>
      )}

      {hasSection("viewMode") && (
        <SegmentedControl
          size="sm"
          ariaLabel={t("view_label")}
          value={value.viewMode}
          onChange={(viewMode) => onChange({ viewMode })}
          options={[
            {
              value: "poster",
              ariaLabel: t("view_poster"),
              label: <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />,
            },
            {
              value: "list",
              ariaLabel: t("view_list"),
              label: <List className="w-3.5 h-3.5" aria-hidden="true" />,
            },
          ]}
        />
      )}

      {showReset && onReset && (
        <button
          type="button"
          onClick={onReset}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-[10px] px-3 min-h-[36px] text-xs font-semibold text-muted hover:text-foreground cursor-pointer",
            resetAlignRight && "ml-auto"
          )}
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{resetLabel ?? t("clear_filters")}</span>
        </button>
      )}
    </>
  )
}
