"use client"

import { useCallback, useEffect, useRef, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import Image from "next/image"
import { Feather, Loader2, Maximize2 } from "lucide-react"
import type { OtherAcquisitionType, PlaythroughStatus } from "@generated/prisma/enums"
import { useLanguage } from "@/contexts/LanguageContext"
import { useToast } from "@/contexts/ToastContext"
import {
  LIBRARY_STATUS_META,
  PLAYTHROUGH_STATUS_ORDER,
  STANDARD_PLATFORMS,
  formatDisplayDate,
  getShortPlatformName,
  sortAlphabetically,
} from "@/lib/game-utils"
import {
  isValidDateRange,
  parseExtraExpenseInputs,
  parseOptionalPrice,
  parseOptionalSharePercent,
} from "@/lib/validation"
import {
  deletePlaythrough,
  updatePlaythrough,
  updatePlaythroughRating,
} from "@/lib/actions/library"
import {
  addPlaythroughJournalEntry,
  deletePlaythroughJournalEntry,
  updatePlaythroughJournalEntry,
  uploadPlaythroughInlineImage,
} from "@/lib/actions/journal"
import { Modal } from "@/components/ui/Modal"
import { Button } from "@/components/ui/Button"
import { DateInput } from "@/components/ui/DateInput"
import { Select } from "@/components/ui/Select"
import { FileInput } from "@/components/ui/FileInput"
import { AlertBanner } from "@/components/ui/AlertBanner"
import { SegmentedControl } from "@/components/ui/SegmentedControl"
import { StarRatingInput } from "@/components/ui/StarRatingInput"
import { ConfirmDeleteInline } from "@/components/ui/ConfirmDeleteInline"
import { StatusBadge } from "@/components/ui/StatusBadge"
import { SectionHeader } from "@/components/ui/SectionHeader"
import { MarkdownEditor } from "@/components/markdown/MarkdownEditor"
import { MarkdownRenderer } from "@/components/markdown/MarkdownRenderer"
import {
  PlaythroughAcquisitionFields,
  resolvePhysicalForPurchaseStore,
  type AcquisitionMode,
  type PlaythroughAcquisitionValues,
} from "@/components/game/PlaythroughAcquisitionFields"
import { CompanionInput } from "@/components/game/CompanionInput"
import type { PlanOption, StoreOption } from "@/components/game/AddToLibraryModal"

export interface PlaythroughJournalItem {
  id: string
  title: string | null
  content: string
  isReview: boolean
  imageUrl: string | null
  createdAt: string
}

export interface FullPlaythroughData {
  id: string
  number: number
  status: PlaythroughStatus
  platform: string
  startDate: string | null
  endDate: string | null
  companions: string[]
  rating: number | null
  review: string | null
  isPhysical: boolean
  purchaseGifted: boolean
  purchasePrice: number | null
  purchaseSharePercent: number | null
  purchaseStoreId: string | null
  purchaseDate: string | null
  saleGifted: boolean
  salePrice: number | null
  saleSharePercent: number | null
  saleStoreId: string | null
  saleDate: string | null
  extraExpenses: number[]
  includedInPlan: boolean
  planId: string | null
  otherAcquisition: OtherAcquisitionType | null
  journalEntries: PlaythroughJournalItem[]
}

interface PlaythroughModalProps {
  open: boolean
  onClose: () => void
  gameId: string
  gameTitle: string
  playthrough: FullPlaythroughData
  customPlatforms: string[]
  companionSuggestions: string[]
  stores: StoreOption[]
  plans: PlanOption[]
}

interface DetailsDraft extends PlaythroughAcquisitionValues {
  opinion: string
  status: PlaythroughStatus
  platform: string
  startDate: string
  endDate: string
  companions: string[]
  acquisitionMode: AcquisitionMode
}

const AUTOSAVE_DEBOUNCE_MS = 650

function createInitialDraft(playthrough: FullPlaythroughData): DetailsDraft {
  return {
    opinion: playthrough.review ?? "",
    status: playthrough.status,
    platform: playthrough.platform,
    startDate: playthrough.startDate ?? "",
    endDate: playthrough.endDate ?? "",
    companions: playthrough.companions,
    acquisitionMode: playthrough.includedInPlan
      ? "plan"
      : playthrough.otherAcquisition
        ? "other"
        : "price",
    planId: playthrough.planId ?? "",
    otherAcquisition: playthrough.otherAcquisition ?? "",
    isPhysical: playthrough.isPhysical,
    purchaseGifted: playthrough.purchaseGifted,
    purchasePrice: playthrough.purchasePrice != null ? String(playthrough.purchasePrice) : "",
    purchaseSharePercent:
      playthrough.purchaseSharePercent != null ? String(playthrough.purchaseSharePercent) : "",
    purchaseStoreId: playthrough.purchaseStoreId ?? "",
    purchaseDate: playthrough.purchaseDate ?? "",
    saleGifted: playthrough.saleGifted,
    salePrice: playthrough.salePrice != null ? String(playthrough.salePrice) : "",
    saleSharePercent:
      playthrough.saleSharePercent != null ? String(playthrough.saleSharePercent) : "",
    saleStoreId: playthrough.saleStoreId ?? "",
    saleDate: playthrough.saleDate ?? "",
    extraExpenses: (playthrough.extraExpenses ?? []).map((n) => String(n)),
  }
}

export function PlaythroughModal({
  open,
  onClose,
  gameId,
  gameTitle,
  playthrough,
  customPlatforms,
  companionSuggestions,
  stores,
  plans,
}: PlaythroughModalProps) {
  const { t } = useLanguage()
  const { showToast } = useToast()
  const router = useRouter()
  const [mobileTab, setMobileTab] = useState<"journal" | "details">("journal")
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const autosaveToastId = `playthrough-autosave-${playthrough.id}`

  // Journal composer state
  const [entries, setEntries] = useState<PlaythroughJournalItem[]>(playthrough.journalEntries)
  const [composerText, setComposerText] = useState("")
  const [captureFile, setCaptureFile] = useState<File | null>(null)
  const [fileInputKey, setFileInputKey] = useState(0)

  // Fullscreen writer: either creating a new "Reseña" or editing/reading an existing entry
  const [fullscreenMode, setFullscreenMode] = useState<
    | null
    | { kind: "new-review"; title: string; content: string }
    | { kind: "edit-entry"; entry: PlaythroughJournalItem; title: string; content: string }
  >(null)

  // Playthrough details & rating state
  const [rating, setRating] = useState<number>(playthrough.rating ?? 0)
  const [draft, setDraft] = useState<DetailsDraft>(() => createInitialDraft(playthrough))
  const draftRef = useRef<DetailsDraft>(draft)
  const lastSavedSnapshotRef = useRef<string>(JSON.stringify(draft))
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const saveSeqRef = useRef(0)
  const invalidDateFieldsRef = useRef(new Set<string>())

  const allPlatforms = sortAlphabetically(
    Array.from(new Set([...STANDARD_PLATFORMS, ...customPlatforms, playthrough.platform]))
  )

  const persistDraft = useCallback(
    async (target: DetailsDraft) => {
      const snapshot = JSON.stringify(target)
      if (invalidDateFieldsRef.current.size > 0) {
        showToast({
          id: autosaveToastId,
          status: "error",
          message: t("date_invalid_format"),
        })
        return
      }
      if (snapshot === lastSavedSnapshotRef.current) return

      if (!isValidDateRange(target.startDate, target.endDate)) {
        showToast({
          id: autosaveToastId,
          status: "error",
          message: t("playthrough_date_order_error"),
        })
        return
      }

      const isPlan = target.acquisitionMode === "plan"
      const isOther = target.acquisitionMode === "other"
      const isNonPurchase = isPlan || isOther
      const parsedPurchase =
        isNonPurchase || target.purchaseGifted
          ? { valid: true as const, value: null }
          : parseOptionalPrice(target.purchasePrice)
      const parsedSale =
        isNonPurchase || target.saleGifted
          ? { valid: true as const, value: null }
          : parseOptionalPrice(target.salePrice)
      const parsedPurchaseShare =
        isNonPurchase || target.purchaseGifted
          ? { valid: true as const, value: null }
          : parseOptionalSharePercent(target.purchaseSharePercent)
      const parsedSaleShare =
        isNonPurchase || target.saleGifted
          ? { valid: true as const, value: null }
          : parseOptionalSharePercent(target.saleSharePercent)
      const parsedExpenses = isNonPurchase
        ? { valid: true as const, values: [] as number[] }
        : parseExtraExpenseInputs(target.extraExpenses)

      if (!parsedPurchase.valid || !parsedSale.valid || !parsedExpenses.valid) {
        showToast({
          id: autosaveToastId,
          status: "error",
          message: t("playthrough_price_invalid"),
        })
        return
      }
      if (!parsedPurchaseShare.valid || !parsedSaleShare.valid) {
        showToast({
          id: autosaveToastId,
          status: "error",
          message: t("partial_percent_invalid"),
        })
        return
      }

      const seq = ++saveSeqRef.current
      showToast({
        id: autosaveToastId,
        status: "loading",
        message: t("autosave_saving"),
      })

      try {
        const res = await updatePlaythrough(playthrough.id, gameId, {
          status: target.status,
          platform: target.platform,
          startDate: target.startDate || null,
          endDate: target.endDate || null,
          review: target.opinion,
          companions: target.companions,
          includedInPlan: isPlan,
          planId: isPlan ? target.planId || null : null,
          otherAcquisition: isOther ? (target.otherAcquisition || "DOWNLOADED") : null,
          isPhysical: target.isPhysical,
          purchaseGifted: !isNonPurchase && target.purchaseGifted,
          purchasePrice: isNonPurchase || target.purchaseGifted ? null : parsedPurchase.value,
          purchaseSharePercent:
            isNonPurchase || target.purchaseGifted ? null : parsedPurchaseShare.value,
          purchaseStoreId: isNonPurchase || target.purchaseGifted ? null : target.purchaseStoreId || null,
          purchaseDate: isNonPurchase ? null : target.purchaseDate || null,
          saleGifted: !isNonPurchase && target.saleGifted,
          salePrice: isNonPurchase || target.saleGifted ? null : parsedSale.value,
          saleSharePercent: isNonPurchase || target.saleGifted ? null : parsedSaleShare.value,
          saleStoreId: isNonPurchase || target.saleGifted ? null : target.saleStoreId || null,
          saleDate: isNonPurchase ? null : target.saleDate || null,
          extraExpenses: isNonPurchase ? [] : parsedExpenses.values,
        })

        if (seq !== saveSeqRef.current) return

        if (res.success) {
          lastSavedSnapshotRef.current = snapshot
          showToast({
            id: autosaveToastId,
            status: "success",
            message: t("autosave_saved"),
          })
          router.refresh()
        } else {
          showToast({
            id: autosaveToastId,
            status: "error",
            message: res.error || t("autosave_error"),
          })
        }
      } catch {
        if (seq !== saveSeqRef.current) return
        showToast({
          id: autosaveToastId,
          status: "error",
          message: t("autosave_error"),
        })
      }
    },
    [autosaveToastId, gameId, playthrough.id, router, showToast, t]
  )

  const updateDraft = useCallback(
    (patch: Partial<DetailsDraft>, options?: { immediate?: boolean }) => {
      const next: DetailsDraft = { ...draftRef.current, ...patch }
      draftRef.current = next
      setDraft(next)

      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current)
        saveTimerRef.current = null
      }

      if (options?.immediate) {
        void persistDraft(next)
      } else {
        saveTimerRef.current = setTimeout(() => {
          saveTimerRef.current = null
          void persistDraft(draftRef.current)
        }, AUTOSAVE_DEBOUNCE_MS)
      }
    },
    [persistDraft]
  )

  const handleDateValidityChange = useCallback((field: string, valid: boolean) => {
    if (valid) {
      invalidDateFieldsRef.current.delete(field)
    } else {
      invalidDateFieldsRef.current.add(field)
    }
  }, [])

  const flushPendingSave = useCallback(() => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current)
      saveTimerRef.current = null
      void persistDraft(draftRef.current)
    }
  }, [persistDraft])

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current)
        saveTimerRef.current = null
      }
    }
  }, [])

  const handleClose = useCallback(() => {
    flushPendingSave()
    onClose()
  }, [flushPendingSave, onClose])

  const handleAcquisitionFieldChange = useCallback(
    <K extends keyof PlaythroughAcquisitionValues>(
      field: K,
      value: PlaythroughAcquisitionValues[K]
    ) => {
      const immediate =
        field === "planId" ||
        field === "otherAcquisition" ||
        field === "isPhysical" ||
        field === "purchaseGifted" ||
        field === "saleGifted" ||
        field === "purchaseStoreId" ||
        field === "saleStoreId"
      updateDraft({ [field]: value } as Partial<DetailsDraft>, { immediate })
    },
    [updateDraft]
  )

  const uploadInlineImage = async (file: File): Promise<string | null> => {
    const fd = new FormData()
    fd.append("file", file)
    const res = await uploadPlaythroughInlineImage(playthrough.id, fd)
    if (res.success && res.url) return res.url
    setError(res.error || "Erro ao subir a imaxe.")
    return null
  }

  const handleAddJournalEntry = () => {
    if (!composerText.trim() && !captureFile) return
    setError(null)
    startTransition(async () => {
      const fd = new FormData()
      fd.append("content", composerText)
      fd.append("privacyLevel", "PRIVATE")
      if (captureFile) fd.append("image", captureFile)
      const res = await addPlaythroughJournalEntry(playthrough.id, gameId, fd)
      if (res.success && res.data) {
        setEntries((prev) => [res.data!, ...prev])
        setComposerText("")
        setCaptureFile(null)
        setFileInputKey((k) => k + 1)
        router.refresh()
      } else {
        setError(res.error || "Erro ao gardar a entrada.")
      }
    })
  }

  const handleSaveFullscreen = () => {
    if (!fullscreenMode) return
    setError(null)
    if (fullscreenMode.kind === "new-review") {
      if (!fullscreenMode.content.trim() && !fullscreenMode.title.trim()) return
      startTransition(async () => {
        const fd = new FormData()
        fd.append("title", fullscreenMode.title)
        fd.append("content", fullscreenMode.content)
        fd.append("isReview", "true")
        fd.append("privacyLevel", "PRIVATE")
        const res = await addPlaythroughJournalEntry(playthrough.id, gameId, fd)
        if (res.success && res.data) {
          setEntries((prev) => [res.data!, ...prev])
          setFullscreenMode(null)
          router.refresh()
        } else {
          setError(res.error || "Erro ao publicar a reseña.")
        }
      })
    } else {
      const target = fullscreenMode.entry
      startTransition(async () => {
        const res = await updatePlaythroughJournalEntry(target.id, playthrough.id, {
          title: fullscreenMode.title,
          content: fullscreenMode.content,
        })
        if (res.success && res.data) {
          setEntries((prev) => prev.map((e) => (e.id === target.id ? res.data! : e)))
          setFullscreenMode(null)
          router.refresh()
        } else {
          setError(res.error || "Erro ao actualizar a entrada.")
        }
      })
    }
  }

  const handleDeleteJournalEntry = (entryId: string) => {
    setError(null)
    startTransition(async () => {
      const res = await deletePlaythroughJournalEntry(entryId, playthrough.id, gameId)
      if (res.success) {
        setEntries((prev) => prev.filter((e) => e.id !== entryId))
        router.refresh()
      } else {
        setError(res.error || "Erro ao eliminar a entrada.")
      }
    })
  }

  const handleRatingChange = async (next: number) => {
    const prev = rating
    setRating(next)
    const seq = ++saveSeqRef.current
    showToast({
      id: autosaveToastId,
      status: "loading",
      message: t("autosave_saving"),
    })
    try {
      const res = await updatePlaythroughRating(
        playthrough.id,
        gameId,
        next > 0 ? next : null
      )
      if (seq !== saveSeqRef.current) return
      if (res.success) {
        showToast({
          id: autosaveToastId,
          status: "success",
          message: t("autosave_saved"),
        })
        router.refresh()
      } else {
        setRating(prev)
        showToast({
          id: autosaveToastId,
          status: "error",
          message: res.error || t("autosave_error"),
        })
      }
    } catch {
      if (seq !== saveSeqRef.current) return
      setRating(prev)
      showToast({
        id: autosaveToastId,
        status: "error",
        message: t("autosave_error"),
      })
    }
  }

  const handleDeletePlaythrough = () => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current)
      saveTimerRef.current = null
    }
    saveSeqRef.current += 1
    startTransition(async () => {
      const res = await deletePlaythrough(playthrough.id, gameId)
      if (res.success) {
        onClose()
        router.refresh()
      } else {
        setError(res.error || "Erro ao eliminar a partida.")
      }
    })
  }

  const selectInputClass =
    "w-full min-h-[40px] rounded-xl border border-transparent bg-surface-grouped px-3 py-2 text-sm text-foreground outline-none focus:border-primary"

  const journalColumn = (
    <div className="flex flex-col gap-5">
      <div className="rounded-2xl bg-surface border border-separator p-4 flex flex-col gap-3">
        <MarkdownEditor
          value={composerText}
          onChange={setComposerText}
          placeholder={t("journal_write_placeholder")}
          onUploadImage={uploadInlineImage}
          expandTitle={`${gameTitle} · #${playthrough.number}`}
          minRows={3}
          disabled={isPending}
          footer={
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <div className="flex items-center gap-2">
                <FileInput
                  key={fileInputKey}
                  accept="image/*"
                  buttonLabel={t("journal_capture_btn")}
                  disabled={isPending}
                  onChange={(e) => setCaptureFile(e.target.files?.[0] ?? null)}
                />
                <Button
                  type="button"
                  size="sm"
                  variant="tinted"
                  disabled={isPending}
                  onClick={() =>
                    setFullscreenMode({ kind: "new-review", title: "", content: "" })
                  }
                >
                  <Feather className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t("journal_review_btn")}</span>
                </Button>
              </div>
              <Button
                type="button"
                size="sm"
                disabled={isPending || (!composerText.trim() && !captureFile)}
                onClick={handleAddJournalEntry}
              >
                {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                <span>{t("journal_save_entry")}</span>
              </Button>
            </div>
          }
        />
      </div>

      {/* Timeline */}
      {entries.length > 0 && (
        <div className="flex flex-col gap-3">
          {entries.map((entry) => (
            <article
              key={entry.id}
              className="rounded-2xl bg-surface border border-separator p-4 flex flex-col gap-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  {entry.isReview && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-primary-tint px-2 py-0.5 text-[10px] font-status font-semibold text-primary-text">
                      <Feather className="w-3 h-3" aria-hidden="true" />
                      {t("journal_review_badge")}
                    </span>
                  )}
                  <time className="font-mono text-[11px] text-label-tertiary">
                    {formatDisplayDate(entry.createdAt.slice(0, 10), true)}
                  </time>
                </div>

                {/* Delete with inline confirmation + Expand button to its right */}
                <div className="flex items-center gap-1 shrink-0">
                  <ConfirmDeleteInline
                    disabled={isPending}
                    onConfirm={() => handleDeleteJournalEntry(entry.id)}
                  />
                  <button
                    type="button"
                    aria-label={t("md_expand")}
                    title={t("md_expand")}
                    onClick={() =>
                      setFullscreenMode({
                        kind: "edit-entry",
                        entry,
                        title: entry.title ?? "",
                        content: entry.content,
                      })
                    }
                    className="p-1.5 rounded-lg text-label-tertiary hover:text-foreground hover:bg-fill-tertiary transition-colors cursor-pointer"
                  >
                    <Maximize2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {entry.title && (
                <h4 className="font-display text-base font-bold text-foreground">
                  {entry.title}
                </h4>
              )}
              {entry.content && <MarkdownRenderer source={entry.content} />}
              {entry.imageUrl && (
                <div className="relative w-full aspect-video rounded-xl overflow-hidden bg-surface-grouped border border-separator">
                  <Image
                    src={entry.imageUrl}
                    alt={entry.title || gameTitle}
                    fill
                    sizes="(max-width: 768px) 92vw, 520px"
                    className="object-cover"
                  />
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  )

  const detailsColumn = (
    <div className="flex flex-col gap-5">
      <section>
        <SectionHeader>{t("game_rating_title")}</SectionHeader>
        <div className="rounded-2xl bg-surface border border-separator p-4 flex flex-col gap-3">
          <StarRatingInput value={rating} onChange={handleRatingChange} disabled={isPending} showValue />
          <textarea
            value={draft.opinion}
            onChange={(e) => updateDraft({ opinion: e.target.value })}
            onBlur={flushPendingSave}
            rows={2}
            placeholder={t("journal_opinion_placeholder")}
            className="w-full rounded-xl bg-surface-grouped px-3 py-2 text-sm text-foreground placeholder:text-label-tertiary focus:outline-2 focus:outline-primary resize-none"
          />
        </div>
      </section>

      {/* Card 1: Status, Platform, Dates, Companions */}
      <div className="flex flex-col gap-3 rounded-2xl bg-surface border border-separator p-4">
        <Select
          label={t("status_label")}
          value={draft.status}
          disabled={isPending}
          onChange={(e) =>
            updateDraft({ status: e.target.value as PlaythroughStatus }, { immediate: true })
          }
        >
          {PLAYTHROUGH_STATUS_ORDER.map((s) => (
            <option key={s} value={s}>
              {LIBRARY_STATUS_META[s].parent
                ? `↳ ${t(LIBRARY_STATUS_META[s].i18nKey)}`
                : t(LIBRARY_STATUS_META[s].i18nKey)}
            </option>
          ))}
        </Select>

        <Select
          label={t("platform_label")}
          value={draft.platform}
          disabled={isPending}
          onChange={(e) => updateDraft({ platform: e.target.value }, { immediate: true })}
        >
          {allPlatforms.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </Select>

        <div className="grid grid-cols-2 gap-2.5">
          <DateInput
            label={t("start_date_label")}
            value={draft.startDate}
            onChange={(iso) => updateDraft({ startDate: iso })}
            onValidityChange={(valid) => handleDateValidityChange("startDate", valid)}
            onBlur={flushPendingSave}
            allowPartial
            disabled={isPending}
          />
          <DateInput
            label={t("end_date_label")}
            value={draft.endDate}
            onChange={(iso) => updateDraft({ endDate: iso })}
            onValidityChange={(valid) => handleDateValidityChange("endDate", valid)}
            onBlur={flushPendingSave}
            allowPartial
            disabled={isPending}
          />
        </div>

        <CompanionInput
          value={draft.companions}
          suggestions={companionSuggestions}
          onChange={(next) => updateDraft({ companions: next }, { immediate: true })}
          disabled={isPending}
        />
      </div>

      {/* Card 2: Purchase, Sale, Plan */}
      <div className="flex flex-col gap-3 rounded-2xl bg-surface border border-separator p-4">
        <PlaythroughAcquisitionFields
          mode={draft.acquisitionMode}
          onModeChange={(nextMode) =>
            updateDraft(
              {
                acquisitionMode: nextMode,
                ...(nextMode === "other" && !draft.otherAcquisition
                  ? { otherAcquisition: "DOWNLOADED" as OtherAcquisitionType }
                  : {}),
                ...(nextMode === "price" && draft.acquisitionMode !== "price"
                  ? {
                      isPhysical:
                        resolvePhysicalForPurchaseStore(stores, draft.purchaseStoreId) ?? true,
                    }
                  : {}),
              },
              { immediate: true }
            )
          }
          stores={stores}
          plans={plans}
          layout="stacked"
          disabled={isPending}
          inputClassName={selectInputClass}
          values={{
            planId: draft.planId,
            otherAcquisition: draft.otherAcquisition,
            isPhysical: draft.isPhysical,
            purchaseGifted: draft.purchaseGifted,
            purchasePrice: draft.purchasePrice,
            purchaseSharePercent: draft.purchaseSharePercent,
            purchaseStoreId: draft.purchaseStoreId,
            purchaseDate: draft.purchaseDate,
            saleGifted: draft.saleGifted,
            salePrice: draft.salePrice,
            saleSharePercent: draft.saleSharePercent,
            saleStoreId: draft.saleStoreId,
            saleDate: draft.saleDate,
            extraExpenses: draft.extraExpenses,
          }}
          onChange={handleAcquisitionFieldChange}
          onChangePatch={(patch) => updateDraft(patch, { immediate: true })}
          onBlur={flushPendingSave}
          onDateValidityChange={handleDateValidityChange}
        />
      </div>

      <div className="flex justify-center pt-1">
        <ConfirmDeleteInline
          showLabel
          label={t("journal_delete_playthrough")}
          disabled={isPending}
          onConfirm={handleDeletePlaythrough}
        />
      </div>
    </div>
  )

  return (
    <>
      <Modal
        open={open}
        onClose={handleClose}
        variant="sheet"
        widthClassName="max-w-5xl"
        title={
          <span className="flex items-center justify-center md:justify-start gap-2 min-w-0">
            <span className="font-mono text-sm text-muted">#{playthrough.number}</span>
            <span className="truncate">{gameTitle}</span>
            <StatusBadge status={draft.status} size="xs" className="hidden sm:inline-flex" />
            <span className="hidden sm:inline font-mono text-xs text-muted font-normal">
              {getShortPlatformName(draft.platform)}
            </span>
          </span>
        }
      >
        <div className="p-4 sm:p-6 flex flex-col gap-4">
          {error && <AlertBanner tone="error">{error}</AlertBanner>}

          {/* Mobile segmented switch */}
          <div className="lg:hidden">
            <SegmentedControl
              fullWidth
              ariaLabel="Seccións da partida"
              value={mobileTab}
              onChange={setMobileTab}
              options={[
                { value: "journal", label: t("journal_tab_journal") },
                { value: "details", label: t("journal_tab_details") },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className={mobileTab === "journal" ? "lg:col-span-7" : "hidden lg:block lg:col-span-7"}>
              {journalColumn}
            </div>
            <div className={mobileTab === "details" ? "lg:col-span-5" : "hidden lg:block lg:col-span-5"}>
              {detailsColumn}
            </div>
          </div>
        </div>
      </Modal>

      {/* Fullscreen Review / Entry Writer Modal */}
      <Modal
        open={Boolean(fullscreenMode)}
        onClose={() => setFullscreenMode(null)}
        variant="fullscreen"
        title={
          fullscreenMode?.kind === "new-review"
            ? `${t("journal_review_btn")} · ${gameTitle}`
            : `${gameTitle} · #${playthrough.number}`
        }
        headerActions={
          <Button type="button" size="sm" disabled={isPending} onClick={handleSaveFullscreen}>
            {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
            <span>
              {fullscreenMode?.kind === "new-review"
                ? t("journal_save_review")
                : t("save")}
            </span>
          </Button>
        }
      >
        {fullscreenMode && (
          <div className="max-w-3xl mx-auto p-4 sm:p-6 flex flex-col gap-4 h-full">
            <input
              type="text"
              value={fullscreenMode.title}
              onChange={(e) =>
                setFullscreenMode((prev) => (prev ? { ...prev, title: e.target.value } : null))
              }
              placeholder={t("journal_review_title_placeholder")}
              className="w-full bg-transparent font-display text-2xl font-bold text-foreground placeholder:text-label-tertiary outline-none"
            />
            <MarkdownEditor
              value={fullscreenMode.content}
              onChange={(content) =>
                setFullscreenMode((prev) => (prev ? { ...prev, content } : null))
              }
              allowExpand={false}
              onUploadImage={uploadInlineImage}
              placeholder={t("journal_write_placeholder")}
              minRows={14}
              disabled={isPending}
              className="flex-1"
            />
          </div>
        )}
      </Modal>
    </>
  )
}
