"use client"

import { useId, useState } from "react"
import { Euro, Gift, Layers, Package, Plus } from "lucide-react"
import type { OtherAcquisitionType } from "@generated/prisma/enums"
import { useLanguage } from "@/contexts/LanguageContext"
import { isDefaultDigitalStore } from "@/lib/default-data"
import { OTHER_ACQUISITION_OPTIONS, sortByNameAlphabetically } from "@/lib/game-utils"
import { SegmentedControl } from "@/components/ui/SegmentedControl"
import { FieldLabel } from "@/components/ui/FieldLabel"
import { DateInput } from "@/components/ui/DateInput"

export type AcquisitionMode = "price" | "plan" | "other"

export interface NamedOption {
  id: string
  name: string
}

export interface PlaythroughAcquisitionDefaults {
  planId?: string | null
  otherAcquisition?: OtherAcquisitionType | null
  isPhysical?: boolean
  purchaseGifted?: boolean
  purchasePrice?: number | null
  purchaseStoreId?: string | null
  purchaseDate?: string | null
  saleGifted?: boolean
  salePrice?: number | null
  saleStoreId?: string | null
  saleDate?: string | null
}

export interface PlaythroughAcquisitionValues {
  planId: string
  otherAcquisition: OtherAcquisitionType | ""
  isPhysical: boolean
  purchaseGifted: boolean
  purchasePrice: string
  purchaseStoreId: string
  purchaseDate: string
  saleGifted: boolean
  salePrice: string
  saleStoreId: string
  saleDate: string
}

export function resolvePhysicalForPurchaseStore(
  stores: NamedOption[],
  storeId: string
): boolean | null {
  if (!storeId) return null
  const store = stores.find((s) => s.id === storeId)
  if (!store) return null
  return !isDefaultDigitalStore(store.name)
}

interface PlaythroughAcquisitionFieldsProps {
  mode: AcquisitionMode
  onModeChange: (mode: AcquisitionMode) => void
  stores: NamedOption[]
  plans: NamedOption[]
  /** Uncontrolled initial values (used by FormData-based forms like AddToLibraryModal). */
  defaults?: PlaythroughAcquisitionDefaults
  /** Controlled values (used by autosaving forms like PlaythroughModal). */
  values?: PlaythroughAcquisitionValues
  /** Fired on any field change when controlled. */
  onChange?: <K extends keyof PlaythroughAcquisitionValues>(
    field: K,
    value: PlaythroughAcquisitionValues[K]
  ) => void
  /** Fired with multiple related field changes at once when controlled (e.g. store auto-adjusts isPhysical). */
  onChangePatch?: (patch: Partial<PlaythroughAcquisitionValues>) => void
  /** Fired when text/number/date inputs blur (e.g. to flush debounced autosave). */
  onBlur?: () => void
  disabled?: boolean
  layout?: "inline" | "stacked"
  inputClassName: string
}

function hasAnyValue(values: (string | number | null | undefined)[]): boolean {
  return values.some((v) => v !== null && v !== undefined && String(v).trim() !== "")
}

/**
 * Shared Purchase/Sale vs Subscription Plan form fields used in both
 * `AddToLibraryModal` and `PlaythroughModal`.
 */
export function PlaythroughAcquisitionFields({
  mode,
  onModeChange,
  stores,
  plans,
  defaults,
  values,
  onChange,
  onChangePatch,
  onBlur,
  disabled = false,
  layout = "inline",
  inputClassName,
}: PlaythroughAcquisitionFieldsProps) {
  const { t } = useLanguage()
  const fieldId = useId()
  const sortedStores = sortByNameAlphabetically(stores)
  const sortedPlans = sortByNameAlphabetically(plans)
  const isStacked = layout === "stacked"
  const isControlled = values !== undefined

  const [uncontrolledIsPhysical, setUncontrolledIsPhysical] = useState(
    defaults?.isPhysical !== false
  )
  const [uncontrolledPurchaseGifted, setUncontrolledPurchaseGifted] = useState(
    Boolean(defaults?.purchaseGifted)
  )
  const [uncontrolledSaleGifted, setUncontrolledSaleGifted] = useState(
    Boolean(defaults?.saleGifted)
  )

  const isPhysical = isControlled ? values.isPhysical : uncontrolledIsPhysical
  const purchaseGifted = isControlled ? values.purchaseGifted : uncontrolledPurchaseGifted
  const saleGifted = isControlled ? values.saleGifted : uncontrolledSaleGifted

  const toggleIsPhysical = () => {
    const next = !isPhysical
    if (isControlled) {
      onChange?.("isPhysical", next)
    } else {
      setUncontrolledIsPhysical(next)
    }
  }

  const handlePurchaseStoreChange = (storeId: string) => {
    const nextPhysical = resolvePhysicalForPurchaseStore(stores, storeId)
    if (isControlled) {
      if (onChangePatch) {
        onChangePatch({
          purchaseStoreId: storeId,
          ...(nextPhysical !== null ? { isPhysical: nextPhysical } : {}),
        })
      } else {
        onChange?.("purchaseStoreId", storeId)
        if (nextPhysical !== null) onChange?.("isPhysical", nextPhysical)
      }
    } else if (nextPhysical !== null) {
      setUncontrolledIsPhysical(nextPhysical)
    }
  }

  const togglePurchaseGifted = () => {
    const next = !purchaseGifted
    if (isControlled) {
      onChange?.("purchaseGifted", next)
    } else {
      setUncontrolledPurchaseGifted(next)
    }
  }

  const toggleSaleGifted = () => {
    const next = !saleGifted
    if (isControlled) {
      onChange?.("saleGifted", next)
    } else {
      setUncontrolledSaleGifted(next)
    }
  }

  const hasPurchaseInfo = isControlled
    ? values.purchaseGifted || hasAnyValue([values.purchasePrice, values.purchaseStoreId, values.purchaseDate])
    : purchaseGifted || hasAnyValue([defaults?.purchasePrice, defaults?.purchaseStoreId, defaults?.purchaseDate])

  const hasSaleInfo = isControlled
    ? values.saleGifted || hasAnyValue([values.salePrice, values.saleStoreId, values.saleDate])
    : saleGifted || hasAnyValue([defaults?.salePrice, defaults?.saleStoreId, defaults?.saleDate])

  const [showPurchase, setShowPurchase] = useState(hasPurchaseInfo)
  const [showSale, setShowSale] = useState(hasSaleInfo)

  const isPurchaseVisible = showPurchase || hasPurchaseInfo
  const isSaleVisible = showSale || hasSaleInfo

  const purchaseButton = (
    <button
      type="button"
      disabled={disabled}
      onClick={() => setShowPurchase(true)}
      className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-amber-300/60 text-amber-300 hover:border-amber-300 hover:bg-amber-300/10 transition-colors inline-flex items-center justify-center gap-1.5 text-xs font-mono uppercase tracking-wider cursor-pointer disabled:opacity-50"
    >
      <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{t("purchase_label")}</span>
    </button>
  )

  const saleButton = (
    <button
      type="button"
      disabled={disabled}
      onClick={() => setShowSale(true)}
      className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-emerald-300/60 text-emerald-300 hover:border-emerald-300 hover:bg-emerald-300/10 transition-colors inline-flex items-center justify-center gap-1.5 text-xs font-mono uppercase tracking-wider cursor-pointer disabled:opacity-50"
    >
      <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{t("sale_label")}</span>
    </button>
  )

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
                <Euro className={isStacked ? "w-3 h-3 shrink-0" : "w-3.5 h-3.5 shrink-0"} aria-hidden="true" />
                <span className="truncate">{t("acquisition_price_tab")}</span>
              </>
            ),
          },
          {
            value: "plan",
            label: (
              <>
                <Layers className={isStacked ? "w-3 h-3 shrink-0" : "w-3.5 h-3.5 shrink-0"} aria-hidden="true" />
                <span className="truncate">{t("acquisition_plan_tab")}</span>
              </>
            ),
          },
          {
            value: "other",
            label: (
              <>
                <Package className={isStacked ? "w-3 h-3 shrink-0" : "w-3.5 h-3.5 shrink-0"} aria-hidden="true" />
                <span className="truncate">{t("acquisition_other_tab")}</span>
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
            {...(isControlled
              ? {
                  value: values.planId,
                  onChange: (e) => onChange?.("planId", e.target.value),
                }
              : { defaultValue: defaults?.planId || "" })}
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
      ) : mode === "other" ? (
        <div className="flex flex-col gap-1.5">
          <FieldLabel htmlFor={`${fieldId}-other`}>{t("other_acquisition_label")}</FieldLabel>
          <select
            id={`${fieldId}-other`}
            name="otherAcquisition"
            {...(isControlled
              ? {
                  value: values.otherAcquisition || "DOWNLOADED",
                  onChange: (e) =>
                    onChange?.("otherAcquisition", e.target.value as OtherAcquisitionType),
                }
              : { defaultValue: defaults?.otherAcquisition || "DOWNLOADED" })}
            disabled={disabled}
            className={inputClassName}
          >
            {OTHER_ACQUISITION_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {t(opt.i18nKey)}
              </option>
            ))}
          </select>
          <p className="text-[11px] text-zinc-400 leading-relaxed">
            {t("other_acquisition_hint")}
          </p>
        </div>
      ) : !isPurchaseVisible && !isSaleVisible ? (
        <div className="grid grid-cols-2 gap-2">
          {purchaseButton}
          {saleButton}
        </div>
      ) : (
        <>
          {isPurchaseVisible ? (
            <div className="space-y-1.5">
              {!isControlled && (
                <>
                  <input type="hidden" name="purchaseGifted" value={purchaseGifted ? "true" : "false"} />
                  <input type="hidden" name="isPhysical" value={isPhysical ? "true" : "false"} />
                </>
              )}
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono uppercase tracking-wider text-amber-300">
                  {t("purchase_label")}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={disabled}
                    aria-pressed={isPhysical}
                    onClick={toggleIsPhysical}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-medium transition-colors cursor-pointer disabled:opacity-50 ${
                      isPhysical
                        ? "bg-primary-tint border-primary-border text-primary-text"
                        : "border-separator text-muted hover:text-foreground hover:border-separator-strong"
                    }`}
                  >
                    <Package className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>{t("physical_label")}</span>
                  </button>
                  <button
                    type="button"
                    disabled={disabled}
                    aria-pressed={purchaseGifted}
                    onClick={togglePurchaseGifted}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-medium transition-colors cursor-pointer disabled:opacity-50 ${
                      purchaseGifted
                        ? "bg-amber-300/15 border-amber-300/60 text-amber-300"
                        : "border-separator text-muted hover:text-foreground hover:border-separator-strong"
                    }`}
                  >
                    <Gift className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>{t("gift_label")}</span>
                  </button>
                </div>
              </div>
              {purchaseGifted ? (
                <DateInput
                  name="purchaseDate"
                  placeholder={t("purchase_gift_date_placeholder")}
                  aria-label={`${t("purchase_label")} ${t("date_label")}`}
                  {...(isControlled
                    ? {
                        value: values.purchaseDate,
                        onChange: (iso) => onChange?.("purchaseDate", iso),
                        onBlur,
                      }
                    : { defaultValue: defaults?.purchaseDate || "" })}
                  disabled={disabled}
                  className={inputClassName}
                />
              ) : (
                <div className={isStacked ? "flex flex-col gap-2" : "grid grid-cols-1 sm:grid-cols-3 gap-2"}>
                  <div className={isStacked ? "grid grid-cols-2 gap-2" : "contents"}>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      name="purchasePrice"
                      placeholder={t("price_label")}
                      aria-label={`${t("purchase_label")} ${t("price_label")}`}
                      {...(isControlled
                        ? {
                            value: values.purchasePrice,
                            onChange: (e) => onChange?.("purchasePrice", e.target.value),
                            onBlur,
                          }
                        : { defaultValue: defaults?.purchasePrice ?? "" })}
                      disabled={disabled}
                      className={inputClassName}
                    />
                    <select
                      name="purchaseStoreId"
                      aria-label={`${t("purchase_label")} ${t("store_label")}`}
                      {...(isControlled
                        ? {
                            value: values.purchaseStoreId,
                            onChange: (e) => handlePurchaseStoreChange(e.target.value),
                          }
                        : {
                            defaultValue: defaults?.purchaseStoreId || "",
                            onChange: (e) => handlePurchaseStoreChange(e.target.value),
                          })}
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
                    {...(isControlled
                      ? {
                          value: values.purchaseDate,
                          onChange: (iso) => onChange?.("purchaseDate", iso),
                          onBlur,
                        }
                      : { defaultValue: defaults?.purchaseDate || "" })}
                    disabled={disabled}
                    className={inputClassName}
                  />
                </div>
              )}
            </div>
          ) : (
            purchaseButton
          )}

          {isSaleVisible ? (
            <div className="space-y-1.5 pt-2.5 border-t border-white/[0.06]">
              {!isControlled && (
                <input type="hidden" name="saleGifted" value={saleGifted ? "true" : "false"} />
              )}
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono uppercase tracking-wider text-emerald-300">
                  {t("sale_label")}
                </span>
                <button
                  type="button"
                  disabled={disabled}
                  aria-pressed={saleGifted}
                  onClick={toggleSaleGifted}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-medium transition-colors cursor-pointer disabled:opacity-50 ${
                    saleGifted
                      ? "bg-emerald-300/15 border-emerald-300/60 text-emerald-300"
                      : "border-separator text-muted hover:text-foreground hover:border-separator-strong"
                  }`}
                >
                  <Gift className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>{t("gift_label")}</span>
                </button>
              </div>
              {saleGifted ? (
                <DateInput
                  name="saleDate"
                  placeholder={t("sale_gift_date_placeholder")}
                  aria-label={`${t("sale_label")} ${t("date_label")}`}
                  {...(isControlled
                    ? {
                        value: values.saleDate,
                        onChange: (iso) => onChange?.("saleDate", iso),
                        onBlur,
                      }
                    : { defaultValue: defaults?.saleDate || "" })}
                  disabled={disabled}
                  className={inputClassName}
                />
              ) : (
                <div className={isStacked ? "flex flex-col gap-2" : "grid grid-cols-1 sm:grid-cols-3 gap-2"}>
                  <div className={isStacked ? "grid grid-cols-2 gap-2" : "contents"}>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      name="salePrice"
                      placeholder={t("price_label")}
                      aria-label={`${t("sale_label")} ${t("price_label")}`}
                      {...(isControlled
                        ? {
                            value: values.salePrice,
                            onChange: (e) => onChange?.("salePrice", e.target.value),
                            onBlur,
                          }
                        : { defaultValue: defaults?.salePrice ?? "" })}
                      disabled={disabled}
                      className={inputClassName}
                    />
                    <select
                      name="saleStoreId"
                      aria-label={`${t("sale_label")} ${t("store_label")}`}
                      {...(isControlled
                        ? {
                            value: values.saleStoreId,
                            onChange: (e) => onChange?.("saleStoreId", e.target.value),
                          }
                        : { defaultValue: defaults?.saleStoreId || "" })}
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
                    {...(isControlled
                      ? {
                          value: values.saleDate,
                          onChange: (iso) => onChange?.("saleDate", iso),
                          onBlur,
                        }
                      : { defaultValue: defaults?.saleDate || "" })}
                    disabled={disabled}
                    className={inputClassName}
                  />
                </div>
              )}
            </div>
          ) : (
            <div className="pt-2.5 border-t border-white/[0.06]">{saleButton}</div>
          )}
        </>
      )}
    </div>
  )
}
