"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FolderOpen,
  Heart,
  ImageOff,
  Loader2,
  Monitor,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react"
import type { OwnershipStatus } from "@generated/prisma/enums"
import { useLanguage } from "@/contexts/LanguageContext"
import {
  LIBRARY_STATUS_META,
  OWNERSHIP_I18N_KEY,
  OWNERSHIP_OPTIONS,
  STANDARD_PLATFORMS,
  STATUS_ORDER,
  sortAlphabetically,
  type LibraryStatusKey,
} from "@/lib/game-utils"
import {
  parseMarkdownGameFile,
  type ImportWarning,
  type ParsedMarkdownGame,
  type ParsedPlaythrough,
} from "@/lib/importers/markdown-importer"
import {
  importStagingGames,
  matchMarkdownGamesWithIGDB,
  searchIGDBForImport,
  type IGDBMatchConfidence,
  type ImportIGDBCandidate,
  type StagingImportGame,
} from "@/lib/actions/import-markdown"
import { PageContainer } from "@/components/ui/PageShell"
import { Button } from "@/components/ui/Button"
import { FileInput } from "@/components/ui/FileInput"
import { AlertBanner } from "@/components/ui/AlertBanner"
import { StatusBadge } from "@/components/ui/StatusBadge"
import { GameCover } from "@/components/ui/GameCover"
import { Select } from "@/components/ui/Select"
import { Input } from "@/components/ui/Input"
import { cn } from "@/components/ui/GlassPanel"

interface ImportLimboClientProps {
  customPlatforms: string[]
  stores: string[]
  plans: string[]
}

interface StagingRow extends ParsedMarkdownGame {
  id: string
  selected: boolean
  igdbStatus: "pending" | IGDBMatchConfidence | "local"
  igdbGame: ImportIGDBCandidate | null
  igdbCandidates: ImportIGDBCandidate[]
  alreadyInLibrary: boolean
}

type FilterTab = "all" | "warnings" | "ready"

const DRAFT_STORAGE_KEY = "ludio_md_import_limbo_v1"
const IGDB_BATCH_SIZE = 8
const IMPORT_BATCH_SIZE = 20

function buildRowWarnings(row: StagingRow): ImportWarning[] {
  const list = [...row.warnings]
  if (row.igdbStatus === "uncertain") {
    list.unshift({
      code: "igdb_uncertain",
      message: "Coincidencia IGDB dubidosa. Selecciona un xogo ou déixao como local.",
    })
  } else if (row.igdbStatus === "not_found") {
    list.unshift({
      code: "igdb_not_found",
      message: "Non se atopou en IGDB. Busca manualmente ou márcao como local.",
    })
  }
  if (row.alreadyInLibrary) {
    list.unshift({
      code: "already_in_library",
      message: "Este xogo xa está na túa biblioteca (omitirase ao importar).",
    })
  }
  return list
}

function hasBlockingOrReviewWarnings(row: StagingRow): boolean {
  return buildRowWarnings(row).some((w) => w.code !== "gallery_images_skipped")
}

export function ImportLimboClient({
  customPlatforms,
  stores,
  plans,
}: ImportLimboClientProps) {
  const { t } = useLanguage()
  const router = useRouter()

  const [rows, setRows] = useState<StagingRow[]>([])
  const [hydrated, setHydrated] = useState(false)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [filterTab, setFilterTab] = useState<FilterTab>("all")
  const [searchText, setSearchText] = useState("")

  // IGDB matching state
  const [matchingProgress, setMatchingProgress] = useState<{ done: number; total: number } | null>(null)

  // Manual IGDB search per expanded row
  const [manualQuery, setManualQuery] = useState("")
  const [manualResults, setManualResults] = useState<ImportIGDBCandidate[]>([])
  const [manualSearching, setManualSearching] = useState(false)
  const [manualError, setManualError] = useState<string | null>(null)

  // Import execution state
  const [importingProgress, setImportingProgress] = useState<{ done: number; total: number } | null>(null)
  const [feedback, setFeedback] = useState<{ tone: "success" | "error" | "info"; text: string } | null>(null)

  const cancelMatchRef = useRef(false)
  const folderInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (folderInputRef.current) {
      folderInputRef.current.setAttribute("webkitdirectory", "")
      folderInputRef.current.setAttribute("directory", "")
    }
  }, [])

  const allPlatforms = useMemo(
    () => sortAlphabetically(Array.from(new Set([...STANDARD_PLATFORMS, "Emulador", ...customPlatforms]))),
    [customPlatforms]
  )
  const allStores = useMemo(() => sortAlphabetically(stores), [stores])
  const allPlans = useMemo(() => sortAlphabetically(plans), [plans])

  // Load saved draft from localStorage once on mount (async microtask avoids hydration mismatch)
  useEffect(() => {
    let active = true
    Promise.resolve().then(() => {
      if (!active) return
      try {
        const saved = window.localStorage.getItem(DRAFT_STORAGE_KEY)
        if (saved) {
          const parsed = JSON.parse(saved)
          if (Array.isArray(parsed)) {
            setRows(parsed)
          }
        }
      } catch {
        // ignore corrupted draft
      } finally {
        setHydrated(true)
      }
    })
    return () => {
      active = false
    }
  }, [])

  // Persist draft to localStorage whenever rows change
  useEffect(() => {
    if (!hydrated) return
    try {
      if (rows.length === 0) {
        window.localStorage.removeItem(DRAFT_STORAGE_KEY)
      } else {
        window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(rows))
      }
    } catch {
      // ignore quota errors
    }
  }, [rows, hydrated])

  const runIGDBMatching = async (targetRows: StagingRow[]) => {
    const toMatch = targetRows.filter((r) => r.igdbStatus === "pending" || r.igdbStatus === "not_found")
    if (toMatch.length === 0) return

    cancelMatchRef.current = false
    setMatchingProgress({ done: 0, total: toMatch.length })

    let done = 0
    for (let i = 0; i < toMatch.length; i += IGDB_BATCH_SIZE) {
      if (cancelMatchRef.current) break
      const slice = toMatch.slice(i, i + IGDB_BATCH_SIZE)
      const res = await matchMarkdownGamesWithIGDB(
        slice.map((r) => ({ key: r.id, searchQuery: r.searchQuery }))
      )

      if (res.success) {
        const byKey = new Map(res.results.map((item) => [item.key, item]))
        setRows((prev) =>
          prev.map((row) => {
            const match = byKey.get(row.id)
            if (!match) return row
            return {
              ...row,
              igdbStatus: match.confidence,
              igdbGame: match.selected,
              igdbCandidates: match.candidates,
              alreadyInLibrary: match.alreadyInLibrary,
              selected: match.alreadyInLibrary ? false : row.selected,
            }
          })
        )
      } else {
        setFeedback({ tone: "error", text: res.error })
        break
      }

      done += slice.length
      setMatchingProgress({ done, total: toMatch.length })
    }

    setMatchingProgress(null)
  }

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return
    setFeedback(null)

    const allFiles = Array.from(fileList)
    const files = allFiles.filter(
      (f) => f.name.toLowerCase().endsWith(".md") && !f.name.startsWith(".")
    )
    const imageFilesCount = allFiles.filter((f) =>
      /\.(png|jpe?g|webp|gif)$/i.test(f.name) && !f.name.startsWith(".")
    ).length

    if (files.length === 0) {
      setFeedback({ tone: "error", text: "Non se atopou ningún arquivo .md na selección." })
      return
    }

    const parsedList = await Promise.all(
      files.map(async (f) => parseMarkdownGameFile(f.name, await f.text()))
    )

    const newRows: StagingRow[] = parsedList.map((parsed, idx) => ({
      ...parsed,
      id: `${Date.now()}-${idx}-${parsed.filename}`,
      selected: true,
      igdbStatus: "pending",
      igdbGame: null,
      igdbCandidates: [],
      alreadyInLibrary: false,
    }))

    const existingNames = new Set(rows.map((r) => r.filename))
    const deduped = newRows.filter((r) => !existingNames.has(r.filename))
    if (deduped.length === 0) {
      setFeedback({ tone: "info", text: "Todos os arquivos .md seleccionados xa estaban no limbo." })
      return
    }

    if (imageFilesCount > 0) {
      setFeedback({
        tone: "info",
        text: `Cargados ${deduped.length} arquivos .md da carpeta (detectáronse ${imageFilesCount} imaxes; a importación de imaxes activarase nunha próxima versión).`,
      })
    }

    setRows((prev) => [...prev, ...deduped])
    await runIGDBMatching(deduped)
  }

  const updateRow = (id: string, updater: (row: StagingRow) => StagingRow) => {
    setRows((prev) => prev.map((r) => (r.id === id ? updater(r) : r)))
  }

  const updatePlaythrough = (
    rowId: string,
    ptIndex: number,
    patch: Partial<ParsedPlaythrough>
  ) => {
    updateRow(rowId, (row) => ({
      ...row,
      playthroughs: row.playthroughs.map((pt, i) => (i === ptIndex ? { ...pt, ...patch } : pt)),
    }))
  }

  const dismissWarning = (rowId: string, code: ImportWarning["code"]) => {
    updateRow(rowId, (row) => ({
      ...row,
      warnings: row.warnings.filter((w) => w.code !== code),
    }))
  }

  const handleManualIGDBSearch = async (query: string) => {
    const trimmed = query.trim()
    if (trimmed.length < 2) return
    setManualSearching(true)
    setManualError(null)
    const res = await searchIGDBForImport(trimmed)
    setManualSearching(false)
    if (res.success) {
      setManualResults(res.candidates)
    } else {
      setManualError(res.error)
    }
  }

  const handleExpandRow = (row: StagingRow) => {
    if (expandedId === row.id) {
      setExpandedId(null)
      return
    }
    setExpandedId(row.id)
    setManualQuery(row.igdbGame?.title || row.searchQuery)
    setManualResults(row.igdbCandidates)
    setManualError(null)
  }

  const handleImportSelected = async () => {
    const selectedRows = rows.filter((r) => r.selected)
    if (selectedRows.length === 0) return

    setFeedback(null)
    setImportingProgress({ done: 0, total: selectedRows.length })

    let totalImportedGames = 0
    let totalMergedGames = 0
    let totalSkippedGames = 0
    let totalPlaythroughs = 0
    const importedIds = new Set<string>()
    let failedError: string | null = null

    // Group rows sharing the same IGDB game ID so they stay in the same batch and merge cleanly
    const batches: StagingRow[][] = []
    const byGameGroup = new Map<string, StagingRow[]>()
    for (const r of selectedRows) {
      const groupKey = r.igdbGame?.id ? `igdb:${r.igdbGame.id}` : `row:${r.id}`
      const list = byGameGroup.get(groupKey)
      if (list) list.push(r)
      else byGameGroup.set(groupKey, [r])
    }
    let currentBatch: StagingRow[] = []
    for (const group of byGameGroup.values()) {
      if (currentBatch.length > 0 && currentBatch.length + group.length > IMPORT_BATCH_SIZE) {
        batches.push(currentBatch)
        currentBatch = []
      }
      currentBatch.push(...group)
    }
    if (currentBatch.length > 0) batches.push(currentBatch)

    let processed = 0
    for (const slice of batches) {
      const payload: StagingImportGame[] = slice.map((r) => ({
        filename: r.filename,
        title: r.title,
        igdbGame: r.igdbGame,
        ownership: r.ownership,
        isFavorite: r.isFavorite,
        quickNotes: r.quickNotes,
        playthroughs: r.playthroughs,
      }))

      const res = await importStagingGames(payload)
      if (!res.success) {
        failedError = res.error
        break
      }

      totalImportedGames += res.summary.importedGames
      totalMergedGames += res.summary.mergedGames
      totalSkippedGames += res.summary.skippedGames
      totalPlaythroughs += res.summary.importedPlaythroughs
      for (const r of slice) importedIds.add(r.id)

      processed += slice.length
      setImportingProgress({ done: processed, total: selectedRows.length })
    }

    setImportingProgress(null)

    if (importedIds.size > 0) {
      setRows((prev) => prev.filter((r) => !importedIds.has(r.id)))
      router.refresh()
    }

    if (failedError) {
      setFeedback({
        tone: "error",
        text: `${failedError} (${totalImportedGames} xogos importados antes do erro).`,
      })
    } else {
      const parts = [
        `${totalImportedGames} xogos importados`,
        `${totalPlaythroughs} partidas`,
        totalMergedGames > 0 ? `${totalMergedGames} fusionados` : null,
        totalSkippedGames > 0 ? `${totalSkippedGames} omitidos (xa na biblioteca)` : null,
      ].filter(Boolean)
      setFeedback({ tone: "success", text: parts.join(" · ") + "." })
    }
  }

  const stats = useMemo(() => {
    let withWarnings = 0
    let ready = 0
    let selected = 0
    let galleryFiles = 0
    let galleryImagesTotal = 0
    for (const r of rows) {
      if (hasBlockingOrReviewWarnings(r)) withWarnings++
      else ready++
      if (r.selected) selected++
      if (r.galleryImageCount > 0) {
        galleryFiles++
        galleryImagesTotal += r.galleryImageCount
      }
    }
    return { total: rows.length, withWarnings, ready, selected, galleryFiles, galleryImagesTotal }
  }, [rows])

  const filteredRows = useMemo(() => {
    const q = searchText.trim().toLowerCase()
    return rows.filter((r) => {
      if (filterTab === "warnings" && !hasBlockingOrReviewWarnings(r)) return false
      if (filterTab === "ready" && hasBlockingOrReviewWarnings(r)) return false
      if (q) {
        const hay = `${r.title} ${r.igdbGame?.title ?? ""} ${r.filename}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [rows, filterTab, searchText])

  const isBusy = Boolean(matchingProgress || importingProgress)

  return (
    <PageContainer innerClassName="max-w-5xl">
      {/* Mobile-only notice: importer is desktop-only */}
      <div className="md:hidden rounded-2xl bg-surface border border-separator p-8 text-center flex flex-col items-center gap-3">
        <div className="w-12 h-12 rounded-2xl bg-primary-tint text-primary-text flex items-center justify-center">
          <Monitor className="w-6 h-6" aria-hidden="true" />
        </div>
        <h1 className="font-display text-lg font-semibold text-foreground">
          {t("settings_import_md")}
        </h1>
        <p className="text-sm text-muted max-w-xs">
          O importador de arquivos Markdown só está dispoñible desde escritorio.
        </p>
        <Link
          href="/settings"
          transitionTypes={["nav-back"]}
          className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-primary-text hover:underline"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>{t("settings")}</span>
        </Link>
      </div>

      {/* Desktop importer */}
      <div className="hidden md:flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col gap-3">
        <Link
          href="/settings"
          transitionTypes={["nav-back"]}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-foreground transition-colors self-start"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>{t("settings")}</span>
        </Link>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              {t("settings_import_md")}
            </h1>
            <p className="text-sm text-muted mt-1">
              Sube arquivos <code className="font-mono text-xs">.md</code> (Bear ou YAML). Revísaos no limbo,
              resolve dúbidas e confirma a importación.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <input
              ref={folderInputRef}
              type="file"
              multiple
              className="hidden"
              disabled={isBusy}
              onChange={(e) => {
                handleFilesSelected(e.target.files)
                e.target.value = ""
              }}
            />
            <Button
              type="button"
              size="sm"
              variant="tinted"
              disabled={isBusy}
              onClick={() => folderInputRef.current?.click()}
            >
              <FolderOpen className="w-4 h-4" aria-hidden="true" />
              <span>Seleccionar carpeta</span>
            </Button>
            <FileInput
              multiple
              accept=".md,text/markdown,text/plain"
              buttonLabel={rows.length > 0 ? "Engadir .md" : "Arquivos .md"}
              disabled={isBusy}
              onChange={(e) => {
                handleFilesSelected(e.target.files)
                e.target.value = ""
              }}
            />
          </div>
        </div>
      </div>

      {/* Progress / Feedback banners */}
      {matchingProgress && (
        <AlertBanner tone="info">
          <div className="flex items-center justify-between gap-3 w-full">
            <span className="inline-flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
              <span>
                Vinculando con IGDB ({matchingProgress.done}/{matchingProgress.total})...
              </span>
            </span>
            <button
              type="button"
              onClick={() => {
                cancelMatchRef.current = true
              }}
              className="text-xs font-semibold underline cursor-pointer shrink-0"
            >
              Cancelar
            </button>
          </div>
        </AlertBanner>
      )}

      {importingProgress && (
        <AlertBanner tone="info">
          <span className="inline-flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
            <span>
              Importando á biblioteca ({importingProgress.done}/{importingProgress.total})...
            </span>
          </span>
        </AlertBanner>
      )}

      {feedback && (
        <AlertBanner tone={feedback.tone}>{feedback.text}</AlertBanner>
      )}

      {stats.galleryFiles > 0 && (
        <AlertBanner tone="warning">
          <span className="inline-flex items-center gap-2">
            <ImageOff className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              Aviso: {stats.galleryFiles}{" "}
              {stats.galleryFiles === 1 ? "arquivo contén" : "arquivos conteñen"}{" "}
              {stats.galleryImagesTotal} imaxes na galería que non se importarán nesta versión (as
              portadas obteñense de IGDB).
            </span>
          </span>
        </AlertBanner>
      )}

      {/* Empty state */}
      {rows.length === 0 ? (
        <div className="rounded-2xl bg-surface border border-separator p-8 sm:p-12 text-center flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-primary-tint text-primary-text flex items-center justify-center">
            <Upload className="w-6 h-6" aria-hidden="true" />
          </div>
          <h2 className="font-display text-lg font-semibold text-foreground">
            Ningún arquivo no limbo
          </h2>
          <p className="text-sm text-muted max-w-md">
            Selecciona os teus arquivos <code className="font-mono text-xs">.md</code>. O borrador
            gárdase automaticamente no navegador para que poidas revisar con calma antes de importar.
          </p>
        </div>
      ) : (
        <>
          {/* Filter & bulk action bar */}
          <div className="rounded-2xl bg-surface border border-separator p-3 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                {(
                  [
                    { key: "all", label: `Todos (${stats.total})` },
                    { key: "warnings", label: `Con avisos (${stats.withWarnings})` },
                    { key: "ready", label: `Listos (${stats.ready})` },
                  ] as { key: FilterTab; label: string }[]
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setFilterTab(tab.key)}
                    className={cn(
                      "px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer",
                      filterTab === tab.key
                        ? "bg-primary-tint text-primary-text"
                        : "bg-fill-tertiary text-muted hover:text-foreground"
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <div className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-surface-grouped border border-separator">
                  <Search className="w-3.5 h-3.5 text-muted shrink-0" aria-hidden="true" />
                  <input
                    type="search"
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    placeholder="Filtrar no limbo..."
                    className="bg-transparent text-xs text-foreground placeholder:text-label-tertiary outline-none w-36 sm:w-44"
                  />
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={isBusy}
                  onClick={() =>
                    setRows((prev) =>
                      prev.map((r) => ({
                        ...r,
                        selected: !hasBlockingOrReviewWarnings(r) && !r.alreadyInLibrary,
                      }))
                    )
                  }
                >
                  Seleccionar listos
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={isBusy}
                  onClick={() => {
                    const allSelected = stats.selected === stats.total
                    setRows((prev) => prev.map((r) => ({ ...r, selected: !allSelected })))
                  }}
                >
                  {stats.selected === stats.total ? "Desmarcar todos" : "Todos"}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={isBusy}
                  onClick={() => runIGDBMatching(rows)}
                  title="Reintentar busca en IGDB para os non vinculados"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>IGDB</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={isBusy}
                  onClick={() => {
                    cancelMatchRef.current = true
                    setRows([])
                    setExpandedId(null)
                    setFeedback(null)
                  }}
                >
                  <Trash2 className="w-3.5 h-3.5 text-[#ff7d75]" aria-hidden="true" />
                  <span>Limpar</span>
                </Button>
              </div>
            </div>
          </div>

          {/* Staging rows table/list */}
          <div className="rounded-2xl bg-surface border border-separator overflow-hidden divide-y divide-separator">
            {filteredRows.length === 0 ? (
              <div className="px-4 py-8 text-center text-sm text-muted">
                Non hai xogos que coincidan con este filtro.
              </div>
            ) : (
            filteredRows.map((row) => {
              const allWarnings = buildRowWarnings(row)
              const reviewWarnings = allWarnings.filter((w) => w.code !== "gallery_images_skipped")
              const isExpanded = expandedId === row.id
              const firstPt = row.playthroughs[0]

              return (
                <div key={row.id} className="flex flex-col">
                  {/* Summary row */}
                  <div
                    className={cn(
                      "px-3.5 py-3 flex items-center gap-3 transition-colors",
                      isExpanded ? "bg-fill-tertiary/60" : "hover:bg-fill-tertiary/40"
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={row.selected}
                      disabled={isBusy}
                      aria-label={`Seleccionar ${row.title}`}
                      onChange={(e) =>
                        updateRow(row.id, (r) => ({ ...r, selected: e.target.checked }))
                      }
                      className="w-4 h-4 accent-primary rounded cursor-pointer shrink-0"
                    />

                    {/* Mini cover */}
                    <div className="w-9 h-12 shrink-0 rounded-md overflow-hidden bg-surface-grouped border border-separator">
                      {row.igdbGame?.coverUrl ? (
                        <GameCover
                          src={row.igdbGame.coverUrl}
                          title={row.igdbGame.title}
                          sizes="36px"
                          className="w-full h-full"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[10px] font-mono text-label-tertiary">
                          MD
                        </div>
                      )}
                    </div>

                    {/* Title & match status */}
                    <button
                      type="button"
                      onClick={() => handleExpandRow(row)}
                      className="flex-1 min-w-0 text-left flex flex-col gap-1 cursor-pointer"
                    >
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-foreground truncate">
                          {row.igdbGame?.title || row.title}
                        </span>
                        {row.igdbGame && row.igdbGame.title.toLowerCase() !== row.title.toLowerCase() && (
                          <span className="text-[11px] text-muted truncate">
                            ({row.title})
                          </span>
                        )}
                        {row.igdbStatus === "matched" && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#30D158]/15 text-[#6CE58B]">
                            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                            IGDB
                          </span>
                        )}
                        {row.igdbStatus === "local" && (
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-fill-tertiary text-muted">
                            Local
                          </span>
                        )}
                        {row.igdbStatus === "pending" && (
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-fill-tertiary text-muted">
                            Buscando...
                          </span>
                        )}
                        {row.isFavorite && (
                          <Heart className="w-3.5 h-3.5 fill-[#ff453a] text-[#ff453a]" aria-hidden="true" />
                        )}
                      </div>

                      <div className="flex items-center gap-2 flex-wrap text-xs text-muted">
                        {firstPt && <StatusBadge status={firstPt.status} size="xs" />}
                        <span className="font-mono text-[11px]">
                          {row.playthroughs.map((p) => p.platform).join(" · ")}
                        </span>
                        {row.ownership && (
                          <span className="text-[11px] px-1.5 py-0.5 rounded bg-surface-grouped border border-separator">
                            {t(OWNERSHIP_I18N_KEY[row.ownership])}
                          </span>
                        )}
                        {firstPt?.rating && (
                          <span className="font-mono text-[11px] text-star">★ {firstPt.rating}/5</span>
                        )}
                        {row.playthroughs.length > 1 && (
                          <span className="text-[11px] font-mono text-primary-text">
                            {row.playthroughs.length} partidas
                          </span>
                        )}
                        {row.galleryImageCount > 0 && (
                          <span
                            className="inline-flex items-center gap-1 text-[11px] text-muted"
                            title="Imaxes na galería non importadas"
                          >
                            <ImageOff className="w-3 h-3" aria-hidden="true" />
                            {row.galleryImageCount}
                          </span>
                        )}
                      </div>
                    </button>

                    {/* Warnings pill + expand toggle */}
                    <div className="flex items-center gap-2 shrink-0">
                      {reviewWarnings.length > 0 && (
                        <button
                          type="button"
                          onClick={() => handleExpandRow(row)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#FF9F0A]/15 text-[#FFBE4D] text-xs font-semibold cursor-pointer"
                        >
                          <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{reviewWarnings.length}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleExpandRow(row)}
                        aria-label="Editar fila"
                        className="p-1.5 rounded-lg text-muted hover:text-foreground hover:bg-fill-tertiary cursor-pointer"
                      >
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Expanded inline editor */}
                  {isExpanded && (
                    <div className="px-4 py-4 bg-surface-grouped/60 border-t border-separator flex flex-col gap-5">
                      {/* Warnings block */}
                      {allWarnings.length > 0 && (
                        <div className="flex flex-col gap-1.5">
                          {allWarnings.map((w, idx) => (
                            <div
                              key={`${w.code}-${idx}`}
                              className={cn(
                                "px-3 py-2 rounded-xl text-xs flex items-center justify-between gap-2",
                                w.code === "gallery_images_skipped"
                                  ? "bg-fill-tertiary text-muted"
                                  : "bg-[#FF9F0A]/12 text-[#FFBE4D] border border-[#FF9F0A]/25"
                              )}
                            >
                              <span className="flex items-center gap-2 min-w-0">
                                <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span className="truncate">{w.message}</span>
                              </span>
                              {w.code !== "igdb_uncertain" &&
                                w.code !== "igdb_not_found" &&
                                w.code !== "already_in_library" &&
                                w.code !== "gallery_images_skipped" && (
                                  <button
                                    type="button"
                                    onClick={() => dismissWarning(row.id, w.code)}
                                    className="text-[11px] font-semibold underline shrink-0 cursor-pointer"
                                  >
                                    Resolvido
                                  </button>
                                )}
                            </div>
                          ))}
                        </div>
                      )}

                      {/* IGDB linker */}
                      <div className="rounded-xl bg-surface border border-separator p-3.5 flex flex-col gap-3">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className="text-xs font-semibold uppercase tracking-wider text-muted flex items-center gap-1.5">
                            <Sparkles className="w-3.5 h-3.5 text-primary-text" aria-hidden="true" />
                            Vinculación IGDB
                          </span>
                          <div className="flex items-center gap-2">
                            <Button
                              type="button"
                              size="sm"
                              variant={row.igdbStatus === "local" ? "tinted" : "ghost"}
                              onClick={() =>
                                updateRow(row.id, (r) => ({
                                  ...r,
                                  igdbStatus: "local",
                                  igdbGame: null,
                                  alreadyInLibrary: false,
                                }))
                              }
                            >
                              Manter como local
                            </Button>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <Input
                            value={manualQuery}
                            onChange={(e) => setManualQuery(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault()
                                handleManualIGDBSearch(manualQuery)
                              }
                            }}
                            placeholder="Buscar título en IGDB..."
                          />
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            disabled={manualSearching}
                            onClick={() => handleManualIGDBSearch(manualQuery)}
                          >
                            {manualSearching ? (
                              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                            ) : (
                              <Search className="w-4 h-4" aria-hidden="true" />
                            )}
                            <span>Buscar</span>
                          </Button>
                        </div>

                        {manualError && <p className="text-xs text-rose-400">{manualError}</p>}

                        {manualResults.length > 0 && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {manualResults.map((cand) => {
                              const active = row.igdbGame?.id === cand.id
                              return (
                                <button
                                  key={cand.id}
                                  type="button"
                                  onClick={() =>
                                    updateRow(row.id, (r) => ({
                                      ...r,
                                      igdbStatus: "matched",
                                      igdbGame: cand,
                                      alreadyInLibrary: Boolean(cand.alreadyInLibrary),
                                      selected: cand.alreadyInLibrary ? false : r.selected,
                                    }))
                                  }
                                  className={cn(
                                    "p-2 rounded-xl border text-left flex items-center gap-2.5 transition-colors cursor-pointer",
                                    active
                                      ? "bg-primary-tint border-primary text-foreground"
                                      : "bg-surface-grouped border-separator hover:border-separator-strong"
                                  )}
                                >
                                  <div className="w-8 h-10 shrink-0 rounded overflow-hidden bg-surface">
                                    {cand.coverUrl && (
                                      <GameCover
                                        src={cand.coverUrl}
                                        title={cand.title}
                                        sizes="32px"
                                        className="w-full h-full"
                                      />
                                    )}
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <p className="text-xs font-semibold truncate">{cand.title}</p>
                                    <div className="flex items-center gap-1.5">
                                      {cand.releaseYear && (
                                        <span className="text-[11px] font-mono text-muted">
                                          {cand.releaseYear}
                                        </span>
                                      )}
                                      {cand.alreadyInLibrary && (
                                        <span className="text-[10px] font-mono text-[#FFBE4D]">
                                          Xa na biblioteca
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                  {active && <Check className="w-4 h-4 text-primary-text shrink-0" />}
                                </button>
                              )
                            })}
                          </div>
                        )}
                      </div>

                      {/* Game-level fields: Title (if local), Ownership, Favorite */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <Input
                          label="Título (se é local)"
                          value={row.title}
                          onChange={(e) =>
                            updateRow(row.id, (r) => ({ ...r, title: e.target.value }))
                          }
                        />
                        <Select
                          label={t("ownership_label")}
                          size="sm"
                          value={row.ownership ?? ""}
                          onChange={(e) =>
                            updateRow(row.id, (r) => ({
                              ...r,
                              ownership: (e.target.value || null) as OwnershipStatus | null,
                            }))
                          }
                        >
                          <option value="">{t("ownership_none")}</option>
                          {OWNERSHIP_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {t(opt.i18nKey)}
                            </option>
                          ))}
                        </Select>
                        <div className="flex items-end">
                          <Button
                            type="button"
                            size="sm"
                            variant={row.isFavorite ? "tinted" : "secondary"}
                            className="w-full"
                            onClick={() =>
                              updateRow(row.id, (r) => ({ ...r, isFavorite: !r.isFavorite }))
                            }
                          >
                            <Heart
                              className={cn(
                                "w-4 h-4",
                                row.isFavorite && "fill-[#ff453a] text-[#ff453a]"
                              )}
                              aria-hidden="true"
                            />
                            <span>{t("favorite")}</span>
                          </Button>
                        </div>
                      </div>

                      {/* Playthroughs */}
                      <div className="flex flex-col gap-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold uppercase tracking-wider text-muted">
                            Partidas ({row.playthroughs.length})
                          </span>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              updateRow(row.id, (r) => ({
                                ...r,
                                playthroughs: [
                                  ...r.playthroughs,
                                  {
                                    status: "NOT_STARTED",
                                    platform: "PC",
                                    rating: null,
                                    startDate: null,
                                    endDate: null,
                                    purchaseDate: null,
                                    purchasePrice: null,
                                    salePrice: null,
                                    storeName: null,
                                    saleStoreName: null,
                                    includedInPlan: false,
                                    planName: null,
                                    review: null,
                                  },
                                ],
                              }))
                            }
                          >
                            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Engadir partida</span>
                          </Button>
                        </div>

                        {row.playthroughs.map((pt, ptIdx) => (
                          <div
                            key={ptIdx}
                            className="rounded-xl bg-surface border border-separator p-3.5 flex flex-col gap-3"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-mono text-xs text-muted">
                                Partida #{ptIdx + 1}
                              </span>
                              {row.playthroughs.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateRow(row.id, (r) => ({
                                      ...r,
                                      playthroughs: r.playthroughs.filter((_, i) => i !== ptIdx),
                                    }))
                                  }
                                  className="text-xs text-[#ff7d75] hover:underline cursor-pointer"
                                >
                                  Eliminar partida
                                </button>
                              )}
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                              <Select
                                label={t("filter_status")}
                                size="sm"
                                value={pt.status}
                                onChange={(e) =>
                                  updatePlaythrough(row.id, ptIdx, {
                                    status: e.target.value as LibraryStatusKey,
                                  })
                                }
                              >
                                {STATUS_ORDER.map((s) => (
                                  <option key={s} value={s}>
                                    {t(LIBRARY_STATUS_META[s].i18nKey)}
                                  </option>
                                ))}
                              </Select>

                              <Input
                                label={t("platform_label")}
                                list="limbo-platforms"
                                value={pt.platform}
                                onChange={(e) =>
                                  updatePlaythrough(row.id, ptIdx, { platform: e.target.value })
                                }
                              />

                              <Select
                                label={t("game_rating_title")}
                                size="sm"
                                value={pt.rating ?? ""}
                                onChange={(e) =>
                                  updatePlaythrough(row.id, ptIdx, {
                                    rating: e.target.value ? Number(e.target.value) : null,
                                  })
                                }
                              >
                                <option value="">{t("game_rating_empty")}</option>
                                {[1, 2, 3, 4, 5].map((n) => (
                                  <option key={n} value={n}>
                                    {n} / 5
                                  </option>
                                ))}
                              </Select>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                              <Input
                                label={t("start_date_label")}
                                placeholder="YYYY o YYYY-MM-DD"
                                value={pt.startDate ?? ""}
                                onChange={(e) =>
                                  updatePlaythrough(row.id, ptIdx, {
                                    startDate: e.target.value || null,
                                  })
                                }
                              />
                              <Input
                                label={t("end_date_label")}
                                placeholder="YYYY o YYYY-MM-DD"
                                value={pt.endDate ?? ""}
                                onChange={(e) =>
                                  updatePlaythrough(row.id, ptIdx, {
                                    endDate: e.target.value || null,
                                  })
                                }
                              />
                              <Input
                                label="Data compra"
                                placeholder="YYYY-MM-DD"
                                value={pt.purchaseDate ?? ""}
                                onChange={(e) =>
                                  updatePlaythrough(row.id, ptIdx, {
                                    purchaseDate: e.target.value || null,
                                  })
                                }
                              />
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                              <Input
                                label="Prezo compra (€)"
                                type="number"
                                step="0.01"
                                min="0"
                                disabled={pt.includedInPlan}
                                value={pt.purchasePrice ?? ""}
                                onChange={(e) => {
                                  const val = e.target.value === "" ? null : Number(e.target.value)
                                  updatePlaythrough(row.id, ptIdx, { purchasePrice: val })
                                  if (val !== null && Number.isFinite(val)) {
                                    dismissWarning(row.id, "invalid_price")
                                  }
                                }}
                              />
                              <Input
                                label="Tenda compra"
                                list="limbo-stores"
                                disabled={pt.includedInPlan}
                                value={pt.storeName ?? ""}
                                onChange={(e) =>
                                  updatePlaythrough(row.id, ptIdx, {
                                    storeName: e.target.value || null,
                                  })
                                }
                              />
                              <Input
                                label="Prezo venda (€)"
                                type="number"
                                step="0.01"
                                min="0"
                                disabled={pt.includedInPlan}
                                value={pt.salePrice ?? ""}
                                onChange={(e) =>
                                  updatePlaythrough(row.id, ptIdx, {
                                    salePrice: e.target.value === "" ? null : Number(e.target.value),
                                  })
                                }
                              />
                              <Input
                                label="Tenda venda"
                                list="limbo-stores"
                                disabled={pt.includedInPlan}
                                value={pt.saleStoreName ?? ""}
                                onChange={(e) =>
                                  updatePlaythrough(row.id, ptIdx, {
                                    saleStoreName: e.target.value || null,
                                  })
                                }
                              />
                              <Input
                                label="Plan (se aplica)"
                                list="limbo-plans"
                                value={pt.includedInPlan ? pt.planName ?? "" : ""}
                                onChange={(e) => {
                                  const val = e.target.value
                                  updatePlaythrough(row.id, ptIdx, {
                                    includedInPlan: Boolean(val.trim()),
                                    planName: val || null,
                                  })
                                }}
                              />
                            </div>

                            <div className="flex flex-col gap-1">
                              <label className="text-[11px] font-mono uppercase tracking-wider text-muted">
                                Reseña da partida
                              </label>
                              <textarea
                                rows={2}
                                value={pt.review ?? ""}
                                onChange={(e) =>
                                  updatePlaythrough(row.id, ptIdx, {
                                    review: e.target.value || null,
                                  })
                                }
                                placeholder="Crítica ou comentarios desta partida..."
                                className="w-full rounded-xl bg-surface-grouped border border-separator px-3 py-2 text-xs text-foreground placeholder:text-label-tertiary outline-none focus:border-primary"
                              />
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Quick Notes */}
                      <div className="flex flex-col gap-1">
                        <label className="text-[11px] font-mono uppercase tracking-wider text-muted">
                          {t("game_quick_notes")}
                        </label>
                        <textarea
                          rows={3}
                          value={row.quickNotes}
                          onChange={(e) =>
                            updateRow(row.id, (r) => ({ ...r, quickNotes: e.target.value }))
                          }
                          placeholder={t("game_quick_notes_placeholder")}
                          className="w-full rounded-xl bg-surface border border-separator px-3 py-2 text-xs text-foreground placeholder:text-label-tertiary outline-none focus:border-primary font-mono"
                        />
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[11px] font-mono text-label-tertiary truncate">
                          {row.filename}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setRows((prev) => prev.filter((r) => r.id !== row.id))
                            setExpandedId(null)
                          }}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#ff7d75] hover:underline cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Descartar do limbo</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )
            })
            )}
          </div>

          {/* Sticky bottom confirmation bar */}
          <div className="sticky bottom-4 z-20 rounded-2xl bg-surface-elevated/95 backdrop-blur-xl border border-separator-strong shadow-2xl px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
            <div className="text-xs text-muted">
              <span className="font-semibold text-foreground">{stats.selected}</span> seleccionados
              de {stats.total} · impórtanse en lotes de {IMPORT_BATCH_SIZE}
            </div>
            <Button
              type="button"
              size="sm"
              disabled={stats.selected === 0 || isBusy}
              onClick={handleImportSelected}
            >
              {importingProgress && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              <span>
                {t("settings_import_confirm")} ({stats.selected})
              </span>
            </Button>
          </div>
        </>
      )}

      {/* Shared datalists for fast autocomplete */}
      <datalist id="limbo-platforms">
        {allPlatforms.map((p) => (
          <option key={p} value={p} />
        ))}
      </datalist>
      <datalist id="limbo-stores">
        {allStores.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
      <datalist id="limbo-plans">
        {allPlans.map((p) => (
          <option key={p} value={p} />
        ))}
      </datalist>
      </div>
    </PageContainer>
  )
}
