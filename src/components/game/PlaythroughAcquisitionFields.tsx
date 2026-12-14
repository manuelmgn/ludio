"use client"

import { useId } from "react"
import { Euro, Layers } from "lucide-react"
import { useLanguage } from "@/contexts/LanguageContext"
import { sortByNameAlphabetically } from "@/lib/game-utils"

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
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-black/35 border border-white/[0.08]">
        <button
          type="button"
          disabled={disabled}
          onClick={() => onModeChange("price")}
          aria-pressed={mode === "price"}
          className={`py-1.5 px-2.5 rounded-lg font-sans transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
            isStacked ? "text-[11px]" : "text-xs"
          } ${
            mode === "price"
              ? "bg-amber-500/20 text-amber-100 border border-amber-400/40 font-medium"
              : "text-zinc-400 hover:text-zinc-200 border border-transparent"
          }`}
        >
          <Euro className={isStacked ? "w-3 h-3" : "w-3.5 h-3.5"} aria-hidden="true" />
          <span>{t("acquisition_price_tab")}</span>
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onModeChange("plan")}
          aria-pressed={mode === "plan"}
          className={`py-1.5 px-2.5 rounded-lg font-sans transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
            isStacked ? "text-[11px]" : "text-xs"
          } ${
            mode === "plan"
              ? "bg-purple-500/25 text-purple-100 border border-purple-400/45 font-medium"
              : "text-zinc-400 hover:text-zinc-200 border border-transparent"
          }`}
        >
          <Layers className={isStacked ? "w-3 h-3" : "w-3.5 h-3.5"} aria-hidden="true" />
          <span>{t("acquisition_plan_tab")}</span>
        </button>
      </div>

      {mode === "plan" ? (
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor={`${fieldId}-plan`}
            className="text-[11px] font-mono uppercase tracking-wider text-purple-200"
          >
            {t("plan_label")}
          </label>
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
              <input
                type="date"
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
              <input
                type="date"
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
