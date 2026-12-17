"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { ChevronDown, ChevronRight, Euro, Loader2 } from "lucide-react"
import { addGameToLibrary } from "@/lib/actions/library"
import {
  isValidDateRange,
  parseExtraExpenseInputs,
  parseOptionalPrice,
  parseOptionalSharePercent,
} from "@/lib/validation"
import {
  LIBRARY_STATUS_META,
  PLAYTHROUGH_STATUS_ORDER,
  STANDARD_PLATFORMS,
  STATUS_ORDER,
  sortAlphabetically,
  type LibraryStatusKey,
} from "@/lib/game-utils"
import { Modal } from "@/components/ui/Modal"
import { Button } from "@/components/ui/Button"
import { DateInput } from "@/components/ui/DateInput"
import { Select } from "@/components/ui/Select"
import { FieldLabel } from "@/components/ui/FieldLabel"
import { AlertBanner } from "@/components/ui/AlertBanner"
import { StarRatingInput } from "@/components/ui/StarRatingInput"
import type { OtherAcquisitionType } from "@generated/prisma/enums"
import { PlaythroughAcquisitionFields, type AcquisitionMode } from "@/components/game/PlaythroughAcquisitionFields"
import { CompanionInput } from "@/components/game/CompanionInput"
import { useLanguage } from "@/contexts/LanguageContext"
import { cn } from "@/components/ui/GlassPanel"

export interface StoreOption {
  id: string
  name: string
}

export interface PlanOption {
  id: string
  name: string
}

interface AddToLibraryModalProps {
  open: boolean
  onClose: () => void
  gameId: string
  gameTitle: string
  releaseYear: number | null
  mode: "add" | "new-playthrough"
  customPlatforms: string[]
  companionSuggestions: string[]
  stores: StoreOption[]
  plans: PlanOption[]
}

export function AddToLibraryModal({
  open,
  onClose,
  gameId,
  gameTitle,
  releaseYear,
  mode,
  customPlatforms,
  companionSuggestions,
  stores,
  plans,
}: AddToLibraryModalProps) {
  const router = useRouter()
  const { t } = useLanguage()
  const [isPending, startTransition] = useTransition()
  const [status, setStatus] = useState<LibraryStatusKey>("PLAYING")
  const [selectedRating, setSelectedRating] = useState<number>(0)
  const [reviewText, setReviewText] = useState("")
  const [companions, setCompanions] = useState<string[]>([])
  const [showPricing, setShowPricing] = useState(false)
  const [acquisitionMode, setAcquisitionMode] = useState<AcquisitionMode>("price")
  const [error, setError] = useState<string | null>(null)

  const allPlatforms = sortAlphabetically(
    Array.from(new Set([...STANDARD_PLATFORMS, ...customPlatforms]))
  )

  const statusKeys = mode === "add" ? STATUS_ORDER : PLAYTHROUGH_STATUS_ORDER
  const isWishlist = status === "WISH"

  const resetAndClose = () => {
    if (isPending) return
    setStatus("PLAYING")
    setSelectedRating(0)
    setReviewText("")
    setCompanions([])
    setShowPricing(false)
    setAcquisitionMode("price")
    setError(null)
    onClose()
  }

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError(null)

    const formData = new FormData(e.currentTarget)
    const platform = isWishlist ? "" : (formData.get("platform") as string)?.trim()
    const startDate = isWishlist ? "" : (formData.get("startDate") as string)?.trim()
    const endDate = isWishlist ? "" : (formData.get("endDate") as string)?.trim()
    const publicReview = status === "COMPLETED" || status === "INFINITE" ? reviewText.trim() : ""

    const isPlan = !isWishlist && showPricing && acquisitionMode === "plan"
    const isOther = !isWishlist && showPricing && acquisitionMode === "other"
    const isNonPurchase = isWishlist || isPlan || isOther
    const planId = (formData.get("planId") as string)?.trim()
    const otherAcquisition = (formData.get("otherAcquisition") as OtherAcquisitionType | null) || "DOWNLOADED"

    const purchaseGifted = !isNonPurchase && formData.get("purchaseGifted") === "true"
    const purchasePriceStr = (formData.get("purchasePrice") as string)?.trim() ?? ""
    const purchaseShareStr = (formData.get("purchaseSharePercent") as string)?.trim() ?? ""
    const purchaseStoreId = (formData.get("purchaseStoreId") as string)?.trim()
    const purchaseDate = (formData.get("purchaseDate") as string)?.trim()
    const saleGifted = !isNonPurchase && formData.get("saleGifted") === "true"
    const salePriceStr = (formData.get("salePrice") as string)?.trim() ?? ""
    const saleShareStr = (formData.get("saleSharePercent") as string)?.trim() ?? ""
    const saleStoreId = (formData.get("saleStoreId") as string)?.trim()
    const saleDate = (formData.get("saleDate") as string)?.trim()
    const isPhysical = !isNonPurchase && formData.get("isPhysical") !== "false"

    if (!isWishlist && !platform) {
      setError("Debes indicar unha plataforma para rexistrar a partida.")
      return
    }
    if (!isWishlist && !isValidDateRange(startDate, endDate)) {
      setError(t("playthrough_date_order_error"))
      return
    }

    const parsedPurchase =
      isNonPurchase || purchaseGifted ? { valid: true as const, value: null } : parseOptionalPrice(purchasePriceStr)
    const parsedSale =
      isNonPurchase || saleGifted ? { valid: true as const, value: null } : parseOptionalPrice(salePriceStr)
    const parsedPurchaseShare =
      isNonPurchase || purchaseGifted
        ? { valid: true as const, value: null }
        : parseOptionalSharePercent(purchaseShareStr)
    const parsedSaleShare =
      isNonPurchase || saleGifted
        ? { valid: true as const, value: null }
        : parseOptionalSharePercent(saleShareStr)
    const rawExpenses = formData.getAll("extraExpenses").map((v) => String(v))
    const parsedExpenses = isNonPurchase
      ? { valid: true as const, values: [] as number[] }
      : parseExtraExpenseInputs(rawExpenses)

    if (!parsedPurchase.valid || !parsedSale.valid || !parsedExpenses.valid) {
      setError(t("playthrough_price_invalid"))
      return
    }
    if (!parsedPurchaseShare.valid || !parsedSaleShare.valid) {
      setError(t("partial_percent_invalid"))
      return
    }

    startTransition(async () => {
      try {
        const res = await addGameToLibrary(gameId, {
          status,
          platform,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          rating: !isWishlist && selectedRating > 0 ? selectedRating : undefined,
          publicReview: publicReview || undefined,
          isPhysical,
          purchaseGifted,
          purchasePrice: parsedPurchase.value ?? undefined,
          purchaseSharePercent: parsedPurchaseShare.value ?? undefined,
          purchaseStoreId: !isNonPurchase && !purchaseGifted ? purchaseStoreId || undefined : undefined,
          purchaseDate: !isNonPurchase ? purchaseDate || undefined : undefined,
          saleGifted,
          salePrice: parsedSale.value ?? undefined,
          saleSharePercent: parsedSaleShare.value ?? undefined,
          saleStoreId: !isNonPurchase && !saleGifted ? saleStoreId || undefined : undefined,
          saleDate: !isNonPurchase ? saleDate || undefined : undefined,
          extraExpenses: !isNonPurchase && parsedExpenses.values.length > 0 ? parsedExpenses.values : undefined,
          includedInPlan: isPlan,
          planId: isPlan ? planId || undefined : undefined,
          otherAcquisition: isOther ? otherAcquisition : undefined,
          companions: isWishlist ? undefined : companions,
        })

        if (res.success) {
          resetAndClose()
          router.refresh()
        } else {
          setError(res.error || t("playthrough_update_error"))
        }
      } catch {
        setError(t("playthrough_update_error"))
      }
    })
  }

  const acquisitionInputClass =
    "w-full min-h-[40px] rounded-xl border border-transparent bg-surface-grouped px-3 py-2 text-sm text-foreground outline-none focus:border-primary"

  return (
    <Modal
      open={open}
      onClose={resetAndClose}
      variant="sheet"
      widthClassName="max-w-lg"
      title={
        <span className="flex flex-col">
          <span>{mode === "new-playthrough" ? t("playthrough_new") : t("add_to_library")}</span>
          <span className="text-xs font-sans font-normal text-muted truncate">
            {gameTitle}
            {releaseYear ? ` (${releaseYear})` : ""}
          </span>
        </span>
      }
    >
      <form onSubmit={handleSubmit} className="p-5 flex flex-col gap-4">
        {error && <AlertBanner tone="error">{error}</AlertBanner>}

        {/* Status grid */}
        <div className="flex flex-col gap-2">
          <FieldLabel>{t("status_label")}</FieldLabel>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {statusKeys.map((id) => {
              const meta = LIBRARY_STATUS_META[id]
              const active = status === id
              return (
                <button
                  key={id}
                  type="button"
                  disabled={isPending}
                  onClick={() => setStatus(id)}
                  aria-pressed={active}
                  className={cn(
                    "px-2.5 py-2 rounded-xl text-xs font-status font-medium border transition-colors flex items-center justify-center gap-1.5 cursor-pointer",
                    active
                      ? "bg-primary-tint text-primary-text border-primary-border"
                      : "bg-surface-grouped text-muted border-transparent hover:text-foreground hover:bg-fill-tertiary"
                  )}
                >
                  <span className={cn("w-1.5 h-1.5 rounded-full shrink-0", meta.dot)} aria-hidden="true" />
                  <span className="truncate">{t(meta.i18nKey)}</span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Playthrough fields (hidden when saving as WISH / Desexado) */}
        {!isWishlist && (
          <>
            <Select label={t("platform_label")} name="platform" defaultValue={allPlatforms[0]} disabled={isPending}>
              {allPlatforms.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </Select>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <DateInput
                label={t("start_date_label")}
                name="startDate"
                allowPartial
                disabled={isPending}
              />
              <DateInput
                label={t("end_date_label")}
                name="endDate"
                allowPartial
                disabled={isPending}
              />
            </div>

            <CompanionInput
              value={companions}
              suggestions={companionSuggestions}
              onChange={setCompanions}
              disabled={isPending}
            />

            <div className="flex flex-col gap-1.5">
              <FieldLabel>{t("game_rating_title")}</FieldLabel>
              <StarRatingInput
                value={selectedRating}
                onChange={setSelectedRating}
                disabled={isPending}
                showValue
              />
            </div>

            {(status === "COMPLETED" || status === "INFINITE") && (
              <div className="flex flex-col gap-1.5">
                <FieldLabel>{t("journal_opinion_placeholder")}</FieldLabel>
                <textarea
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                  rows={2}
                  disabled={isPending}
                  placeholder={t("journal_opinion_placeholder")}
                  className="w-full rounded-xl bg-surface-grouped px-3 py-2 text-sm text-foreground placeholder:text-label-tertiary focus:outline-2 focus:outline-primary resize-none"
                />
              </div>
            )}

            <div className="rounded-2xl bg-surface border border-separator overflow-hidden">
              <button
                type="button"
                onClick={() => setShowPricing((v) => !v)}
                aria-expanded={showPricing}
                className="w-full flex items-center justify-between px-4 py-3 text-xs font-semibold text-foreground hover:bg-fill-tertiary transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Euro className="w-3.5 h-3.5 text-primary-text" aria-hidden="true" />
                  <span>{t("game_economy")}</span>
                </span>
                {showPricing ? (
                  <ChevronDown className="w-4 h-4 text-muted" aria-hidden="true" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-muted" aria-hidden="true" />
                )}
              </button>
              {showPricing && (
                <div className="p-4 pt-1 border-t border-separator">
                  <PlaythroughAcquisitionFields
                    mode={acquisitionMode}
                    onModeChange={setAcquisitionMode}
                    stores={stores}
                    plans={plans}
                    disabled={isPending}
                    inputClassName={acquisitionInputClass}
                  />
                </div>
              )}
            </div>
          </>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" size="sm" disabled={isPending} onClick={resetAndClose}>
            {t("cancel")}
          </Button>
          <Button type="submit" size="sm" disabled={isPending}>
            {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
            <span>{t("save")}</span>
          </Button>
        </div>
      </form>
    </Modal>
  )
}
