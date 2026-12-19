"use client"

import { useState } from "react"
import { Gift, Layers, Package } from "lucide-react"
import type { OtherAcquisitionType } from "@generated/prisma/enums"
import { useLanguage } from "@/contexts/LanguageContext"
import {
  OTHER_ACQUISITION_I18N_KEY,
  effectiveAmount,
  formatCurrency,
  formatDisplayDate,
  formatNetCost,
  getShortPlatformName,
  playthroughCost,
  playthroughSaleAmount,
  sumExtraExpenses,
} from "@/lib/game-utils"
import { cn } from "@/components/ui/GlassPanel"
import { SectionHeader } from "@/components/ui/SectionHeader"
import { InsetList, InsetRow } from "@/components/ui/InsetList"
import { Modal } from "@/components/ui/Modal"

export interface EconomyPlaythroughItem {
  id: string
  number: number
  platform: string
  includedInPlan: boolean
  planName: string | null
  otherAcquisition?: OtherAcquisitionType | null
  purchaseGifted?: boolean
  purchasePrice: number | null
  purchaseSharePercent?: number | null
  purchaseStoreName: string | null
  purchaseDate: string | null
  saleGifted?: boolean
  salePrice: number | null
  saleSharePercent?: number | null
  saleStoreName: string | null
  saleDate: string | null
  extraExpenses?: number[]
}

function NetCostValue({
  amount,
  language,
  className,
}: {
  amount: number
  language: "gl" | "pt"
  className?: string
}) {
  const isProfit = Math.round(amount * 100) < 0
  return (
    <span className={cn("font-mono font-semibold tabular-nums", isProfit && "text-[#6ce58b]", className)}>
      {formatNetCost(amount, language)}
    </span>
  )
}

/** Adaptive Economy card: inline detail for 1 purchase; summary + breakdown modal for 2+. */
export function EconomySection({ items }: { items: EconomyPlaythroughItem[] }) {
  const { language, t } = useLanguage()
  const [modalOpen, setModalOpen] = useState(false)

  const relevant = items.filter(
    (p) =>
      p.includedInPlan ||
      p.otherAcquisition != null ||
      p.purchaseGifted ||
      p.saleGifted ||
      p.purchasePrice != null ||
      p.salePrice != null ||
      sumExtraExpenses(p.extraExpenses) > 0
  )
  if (relevant.length === 0) return null

  const purchases = relevant.filter(
    (p) =>
      p.purchaseGifted ||
      p.saleGifted ||
      p.purchasePrice != null ||
      p.salePrice != null ||
      sumExtraExpenses(p.extraExpenses) > 0
  )
  const planOnly = purchases.length === 0 ? relevant.filter((p) => p.includedInPlan) : []
  const otherOnly =
    purchases.length === 0 && planOnly.length === 0
      ? relevant.filter((p) => p.otherAcquisition != null)
      : []

  const totalInvested = purchases.reduce((acc, p) => acc + (playthroughCost(p) ?? 0), 0)
  const totalRecovered = purchases.reduce((acc, p) => acc + (playthroughSaleAmount(p) ?? 0), 0)
  const totalNet = totalInvested - totalRecovered

  const formatAmountWithShare = (
    price: number,
    sharePercent: number | null | undefined,
    prefix = ""
  ) => {
    const effective = effectiveAmount(price, sharePercent) ?? price
    const isPartial = sharePercent != null && sharePercent > 0 && sharePercent < 100
    return (
      <span className="inline-flex items-baseline justify-end gap-1.5 flex-wrap">
        <span>
          {prefix}
          {formatCurrency(effective, language)}
        </span>
        {isPartial && (
          <span className="text-[11px] text-muted font-normal">
            ({sharePercent}% · {formatCurrency(price, language)})
          </span>
        )}
      </span>
    )
  }

  return (
    <section>
      <SectionHeader>{t("game_economy")}</SectionHeader>

      {planOnly.length > 0 && (
        <InsetList>
          <InsetRow
            label={t("acquisition_plan_tab")}
            value={
              <span className="inline-flex items-center justify-end gap-1.5 text-primary-text font-medium">
                <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                {planOnly[0].planName || t("included_in_plan_badge")}
              </span>
            }
          />
        </InsetList>
      )}

      {otherOnly.length > 0 && (
        <InsetList>
          <InsetRow
            label={t("acquisition_other_tab")}
            value={
              <span className="inline-flex items-center justify-end gap-1.5 text-primary-text font-medium">
                <Package className="w-3.5 h-3.5" aria-hidden="true" />
                {otherOnly[0].otherAcquisition
                  ? t(OTHER_ACQUISITION_I18N_KEY[otherOnly[0].otherAcquisition])
                  : null}
              </span>
            }
          />
        </InsetList>
      )}

      {purchases.length === 1 && (
        <InsetList>
          {purchases[0].includedInPlan && (
            <InsetRow
              label={t("acquisition_plan_tab")}
              value={
                <span className="inline-flex items-center justify-end gap-1.5 text-primary-text font-medium">
                  <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                  {purchases[0].planName || t("included_in_plan_badge")}
                </span>
              }
            />
          )}
          {!purchases[0].includedInPlan && purchases[0].otherAcquisition != null && (
            <InsetRow
              label={t("acquisition_other_tab")}
              value={
                <span className="inline-flex items-center justify-end gap-1.5 text-primary-text font-medium">
                  <Package className="w-3.5 h-3.5" aria-hidden="true" />
                  {t(OTHER_ACQUISITION_I18N_KEY[purchases[0].otherAcquisition])}
                </span>
              }
            />
          )}
          {purchases[0].purchaseGifted ? (
            <InsetRow
              label={t("game_economy_purchase")}
              value={
                <span className="inline-flex items-center justify-end gap-1.5 text-amber-300 font-medium">
                  <Gift className="w-3.5 h-3.5" aria-hidden="true" />
                  {t("gift_label")}
                </span>
              }
            />
          ) : (
            purchases[0].purchasePrice != null && (
              <InsetRow
                label={t("game_economy_purchase")}
                value={
                  <span className="font-mono tabular-nums">
                    {formatAmountWithShare(purchases[0].purchasePrice, purchases[0].purchaseSharePercent)}
                  </span>
                }
              />
            )
          )}
          {!purchases[0].purchaseGifted && purchases[0].purchaseStoreName && (
            <InsetRow label={t("store_label")} value={purchases[0].purchaseStoreName} />
          )}
          {purchases[0].purchaseDate && (
            <InsetRow label={t("date_label")} value={formatDisplayDate(purchases[0].purchaseDate)} />
          )}
          {sumExtraExpenses(purchases[0].extraExpenses) > 0 && (
            <InsetRow
              label={
                (purchases[0].extraExpenses?.length ?? 0) > 1
                  ? `${t("expenses_label")} (${purchases[0].extraExpenses!.length})`
                  : t("expenses_label")
              }
              value={
                <span className="font-mono tabular-nums text-sky-300">
                  {formatCurrency(sumExtraExpenses(purchases[0].extraExpenses), language)}
                </span>
              }
            />
          )}
          {purchases[0].saleGifted ? (
            <InsetRow
              label={t("game_economy_sale")}
              value={
                <span className="inline-flex items-center justify-end gap-1.5 text-emerald-300 font-medium">
                  <Gift className="w-3.5 h-3.5" aria-hidden="true" />
                  {t("gift_label")}
                </span>
              }
            />
          ) : (
            purchases[0].salePrice != null && (
              <InsetRow
                label={t("game_economy_sale")}
                value={
                  <span className="font-mono text-[#6ce58b] tabular-nums">
                    {formatAmountWithShare(purchases[0].salePrice, purchases[0].saleSharePercent, "+")}
                  </span>
                }
              />
            )
          )}
          {((!purchases[0].saleGifted && purchases[0].salePrice != null) ||
            (purchases[0].purchasePrice != null && sumExtraExpenses(purchases[0].extraExpenses) > 0)) && (
            <InsetRow
              label={t("game_economy_net")}
              value={<NetCostValue amount={totalNet} language={language} />}
            />
          )}
        </InsetList>
      )}

      {purchases.length >= 2 && (
        <>
          <InsetList>
            <InsetRow
              label={t("game_economy_invested")}
              value={<span className="font-mono tabular-nums">{formatCurrency(totalInvested, language)}</span>}
            />
            {totalRecovered > 0 && (
              <InsetRow
                label={t("game_economy_recovered")}
                value={
                  <span className="font-mono text-[#6ce58b] tabular-nums">
                    {formatCurrency(totalRecovered, language)}
                  </span>
                }
              />
            )}
            <InsetRow
              label={t("game_economy_net")}
              value={<NetCostValue amount={totalNet} language={language} />}
            />
            <InsetRow
              value={<span className="text-primary-text font-medium">{t("game_economy_detail")}</span>}
              onClick={() => setModalOpen(true)}
            />
          </InsetList>

          <Modal
            open={modalOpen}
            onClose={() => setModalOpen(false)}
            variant="sheet"
            widthClassName="max-w-lg"
            title={t("game_economy")}
          >
            <div className="p-5 flex flex-col gap-4">
              {purchases.map((p) => {
                const expensesSum = sumExtraExpenses(p.extraExpenses)
                const net = (playthroughCost(p) ?? 0) - (playthroughSaleAmount(p) ?? 0)
                return (
                  <InsetList key={p.id}>
                    <div className="px-4 py-2.5 bg-fill-tertiary flex items-center justify-between text-xs font-mono text-muted">
                      <span>
                        #{p.number} · {getShortPlatformName(p.platform)}
                      </span>
                      {p.purchaseDate && <span>{formatDisplayDate(p.purchaseDate, true)}</span>}
                    </div>
                    {p.includedInPlan && (
                      <InsetRow
                        label={t("acquisition_plan_tab")}
                        value={
                          <span className="inline-flex items-center justify-end gap-1.5 text-primary-text font-medium">
                            <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                            {p.planName || t("included_in_plan_badge")}
                          </span>
                        }
                      />
                    )}
                    {!p.includedInPlan && p.otherAcquisition != null && (
                      <InsetRow
                        label={t("acquisition_other_tab")}
                        value={
                          <span className="inline-flex items-center justify-end gap-1.5 text-primary-text font-medium">
                            <Package className="w-3.5 h-3.5" aria-hidden="true" />
                            {t(OTHER_ACQUISITION_I18N_KEY[p.otherAcquisition])}
                          </span>
                        }
                      />
                    )}
                    {p.purchaseGifted ? (
                      <InsetRow
                        label={t("game_economy_purchase")}
                        value={
                          <span className="inline-flex items-center justify-end gap-1.5 text-amber-300 font-medium">
                            <Gift className="w-3.5 h-3.5" aria-hidden="true" />
                            {t("gift_label")}
                          </span>
                        }
                      />
                    ) : (
                      p.purchasePrice != null && (
                        <InsetRow
                          label={
                            p.purchaseStoreName
                              ? `${t("game_economy_purchase")} (${p.purchaseStoreName})`
                              : t("game_economy_purchase")
                          }
                          value={
                            <span className="font-mono tabular-nums">
                              {formatAmountWithShare(p.purchasePrice, p.purchaseSharePercent)}
                            </span>
                          }
                        />
                      )
                    )}
                    {expensesSum > 0 && (
                      <InsetRow
                        label={
                          (p.extraExpenses?.length ?? 0) > 1
                            ? `${t("expenses_label")} (${p.extraExpenses!.length})`
                            : t("expenses_label")
                        }
                        value={
                          <span className="font-mono tabular-nums text-sky-300">
                            {formatCurrency(expensesSum, language)}
                          </span>
                        }
                      />
                    )}
                    {p.saleGifted ? (
                      <InsetRow
                        label={t("game_economy_sale")}
                        value={
                          <span className="inline-flex items-center justify-end gap-1.5 text-emerald-300 font-medium">
                            <Gift className="w-3.5 h-3.5" aria-hidden="true" />
                            {t("gift_label")}
                          </span>
                        }
                      />
                    ) : (
                      p.salePrice != null && (
                        <InsetRow
                          label={
                            p.saleStoreName
                              ? `${t("game_economy_sale")} (${p.saleStoreName})`
                              : t("game_economy_sale")
                          }
                          value={
                            <span className="font-mono text-[#6ce58b] tabular-nums">
                              {formatAmountWithShare(p.salePrice, p.saleSharePercent, "+")}
                            </span>
                          }
                        />
                      )
                    )}
                    <InsetRow
                      label={t("game_economy_net")}
                      value={<NetCostValue amount={net} language={language} />}
                    />
                  </InsetList>
                )
              })}

              <InsetList>
                <InsetRow
                  label={t("game_economy_total_net")}
                  value={<NetCostValue amount={totalNet} language={language} className="font-bold text-base" />}
                />
              </InsetList>
            </div>
          </Modal>
        </>
      )}
    </section>
  )
}
