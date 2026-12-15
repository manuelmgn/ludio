"use client"

import { useId } from "react"
import { Euro, Layers } from "lucide-react"
import { useLanguage } from "@/contexts/LanguageContext"
import { sortByNameAlphabetically } from "@/lib/game-utils"
import { SegmentedControl } from "@/components/ui/SegmentedControl"
import { FieldLabel } from "@/components/ui/FieldLabel"
import { DateInput } from "@/components/ui/DateInput"

export interface NamedOption {
  id: string
  name: string
}

export interface PlaythroughAcquisitionDefaults {
  planId?: string | null
  purchasePrice?: number | null
  purchaseStoreId?: string | null
  purchaseDate?: string | null
  salePrice?: number | null
  saleStoreId?: string | null
  saleDate?: string | null
}

interface PlaythroughAcquisitionFieldsProps {
  mode: "price" | "plan"
  onModeChange: (mode: "price" | "plan") => void
  stores: NamedOption[]
  plans: NamedOption[]
  defaults?: PlaythroughAcquisitionDefaults
  disabled?: boolean
  layout?: "inline" | "stacked"
  inputClassName: string
}

/**
 * Shared Purchase/Sale vs Subscription Plan form fields used in both
 * `AddToLibraryModal` and `PlaythroughDetailsCard`.
 */
export function PlaythroughAcquisitionFields({
  mode,
  onModeChange,
  stores,
  plans,
  defaults,
  disabled = false,
  layout = "inline",
  inputClassName,
}: PlaythroughAcquisitionFieldsProps) {
  const { t } = useLanguage()
  const fieldId = useId()
  const sortedStores = sortByNameAlphabetically(stores)
  const sortedPlans = sortByNameAlphabetically(plans)
  const isStacked = layout === "stacked"

  return (
    <div className="flex flex-col gap-3">
      <SegmentedControl
        fullWidth
        size="sm"
        ariaLabel={t("game_economy")}
        value={mode}
        onChange={onModeChange}
        options={[
          {
            value: "price",
            label: (
              <>
                <Euro className={isStacked ? "w-3 h-3" : "w-3.5 h-3.5"} aria-hidden="true" />
                <span>{t("acquisition_price_tab")}</span>
              </>
            ),
          },
          {
            value: "plan",
            label: (
              <>
                <Layers className={isStacked ? "w-3 h-3" : "w-3.5 h-3.5"} aria-hidden="true" />
                <span>{t("acquisition_plan_tab")}</span>
              </>
            ),
          },
        ]}
      />

      {mode === "plan" ? (
        <div className="flex flex-col gap-1.5">
          <FieldLabel htmlFor={`${fieldId}-plan`}>{t("plan_label")}</FieldLabel>
          <select
            id={`${fieldId}-plan`}
            name="planId"
            defaultValue={defaults?.planId || ""}
            disabled={disabled}
            className={inputClassName}
          >
            <option value="">{t("select_plan_optional")}</option>
            {sortedPlans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <p className="text-[11px] text-zinc-400 leading-relaxed">
            {t("plan_included_hint")}
          </p>
        </div>
      ) : (
        <>
          <div className="space-y-1.5">
            <span
              className={`text-[11px] font-mono uppercase tracking-wider ${
                isStacked ? "text-amber-300" : "text-zinc-400"
              }`}
            >
              {t("purchase_label")}
            </span>
            <div className={isStacked ? "flex flex-col gap-2" : "grid grid-cols-1 sm:grid-cols-3 gap-2"}>
              <div className={isStacked ? "grid grid-cols-2 gap-2" : "contents"}>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  name="purchasePrice"
                  placeholder={t("price_label")}
                  aria-label={`${t("purchase_label")} ${t("price_label")}`}
                  defaultValue={defaults?.purchasePrice ?? ""}
                  disabled={disabled}
                  className={inputClassName}
                />
                <select
                  name="purchaseStoreId"
                  aria-label={`${t("purchase_label")} ${t("store_label")}`}
                  defaultValue={defaults?.purchaseStoreId || ""}
                  disabled={disabled}
                  className={inputClassName}
                >
                  <option value="">{t("select_store")}</option>
                  {sortedStores.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <DateInput
                name="purchaseDate"
                aria-label={`${t("purchase_label")} ${t("date_label")}`}
                defaultValue={defaults?.purchaseDate || ""}
                disabled={disabled}
                className={inputClassName}
              />
            </div>
          </div>

          <div className="space-y-1.5 pt-2.5 border-t border-white/[0.06]">
            <span
              className={`text-[11px] font-mono uppercase tracking-wider ${
                isStacked ? "text-emerald-300" : "text-zinc-400"
              }`}
            >
              {t("sale_label")}
            </span>
            <div className={isStacked ? "flex flex-col gap-2" : "grid grid-cols-1 sm:grid-cols-3 gap-2"}>
              <div className={isStacked ? "grid grid-cols-2 gap-2" : "contents"}>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  name="salePrice"
                  placeholder={t("price_label")}
                  aria-label={`${t("sale_label")} ${t("price_label")}`}
                  defaultValue={defaults?.salePrice ?? ""}
                  disabled={disabled}
                  className={inputClassName}
                />
                <select
                  name="saleStoreId"
                  aria-label={`${t("sale_label")} ${t("store_label")}`}
                  defaultValue={defaults?.saleStoreId || ""}
                  disabled={disabled}
                  className={inputClassName}
                >
                  <option value="">{t("select_store")}</option>
                  {sortedStores.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <DateInput
                name="saleDate"
                aria-label={`${t("sale_label")} ${t("date_label")}`}
                defaultValue={defaults?.saleDate || ""}
                disabled={disabled}
                className={inputClassName}
              />
            </div>
          </div>
        </>
      )}
    </div>
  )
}
