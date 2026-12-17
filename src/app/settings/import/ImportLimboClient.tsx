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
  EyeOff,
  FolderOpen,
  Heart,
  ImageOff,
  Images,
  Loader2,
  Monitor,
  Plus,
  RefreshCw,
  RotateCcw,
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
  getEffectiveStatus,
  sortAlphabetically,
  type LibraryStatusKey,
} from "@/lib/game-utils"
import {
  normalizeImagePath,
  parseMarkdownGameFile,
  type ImportWarning,
  type ParsedMarkdownGame,
  type ParsedPlaythrough,
  type ReviewImageMode,
} from "@/lib/importers/markdown-importer"
import { prepareImageForUpload } from "@/lib/importers/image-compress"
import {
  buildFolderMediaMap,
  findUnreferencedMediaByGame,
  getMediaKindFromPath,
  resolveMediaFile,
} from "@/lib/importers/import-media"
import {
  importStagingGames,
  matchMarkdownGamesWithIGDB,
  rollbackImportRun,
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
import { DateInput } from "@/components/ui/DateInput"
import { Modal } from "@/components/ui/Modal"
import { CompanionInput } from "@/components/game/CompanionInput"
import { cn } from "@/components/ui/GlassPanel"
import { isValidDateInput, isValidDateRange } from "@/lib/validation"

interface ImportLimboClientProps {
  customPlatforms: string[]
  stores: string[]
  plans: string[]
  companionSuggestions: string[]
}

interface StagingRow extends ParsedMarkdownGame {
  id: string
  selected: boolean
  igdbStatus: "pending" | IGDBMatchConfidence | "local"
  igdbGame: ImportIGDBCandidate | null
  igdbCandidates: ImportIGDBCandidate[]
  alreadyInLibrary: boolean
  excludedImagePaths: string[]
}

interface UnreferencedMediaPrompt {
  gameId: string
  title: string
  paths: string[]
}

type FilterTab = "all" | "warnings" | "ready"

const DRAFT_STORAGE_KEY = "ludio_md_import_limbo_v1"
const IGDB_BATCH_SIZE = 8
const IMPORT_BATCH_SIZE = 20
const MEDIA_UPLOAD_CONCURRENCY = 4

function collectRowMediaPaths(row: StagingRow): string[] {
  const paths = new Set<string>()
  if (!row.igdbGame && row.coverImagePath) paths.add(row.coverImagePath)
  for (const path of row.galleryImagePaths) paths.add(path)
  for (const path of row.galleryVideoPaths) paths.add(path)
  for (const path of row.noteImagePaths) paths.add(path)
  for (const path of row.reviewImagePaths) paths.add(path)
  return Array.from(paths)
}

function getRowMediaStats(row: StagingRow, mediaFiles: Map<string, File>) {
  const paths = collectRowMediaPaths(row)
  let available = 0
  for (const path of paths) {
    if (resolveMediaFile(mediaFiles, path)) available++
  }
  return { total: paths.length, available }
}

function getDisplayGalleryPaths(row: StagingRow): string[] {
  const paths = [...row.galleryImagePaths, ...row.galleryVideoPaths]
  if (row.reviewImageMode === "gallery_split") {
    const seen = new Set(paths)
    for (const path of row.reviewImagePaths) {
      if (!seen.has(path)) {
        seen.add(path)
        paths.push(path)
      }
    }
  }
  return paths
}

function getRowUploadPaths(row: StagingRow, imageFiles: Map<string, File>): string[] {
  const needed = new Set<string>()
  if (!row.igdbGame && row.coverImagePath && resolveMediaFile(imageFiles, row.coverImagePath)) {
    needed.add(row.coverImagePath)
  }
  const excluded = new Set(row.excludedImagePaths)
  for (const path of getDisplayGalleryPaths(row)) {
    if (!excluded.has(path) && resolveMediaFile(imageFiles, path)) needed.add(path)
  }
  for (const path of row.noteImagePaths) {
    if (resolveMediaFile(imageFiles, path)) needed.add(path)
  }
  if (row.reviewImageMode === "journal_review" || row.reviewImageMode === "journal_entry") {
    for (const path of row.reviewImagePaths) {
      if (resolveMediaFile(imageFiles, path)) needed.add(path)
    }
  }
  return Array.from(needed)
}

function rewriteMarkdownImagePaths(text: string, uploadedByPath: Map<string, string>): string {
  if (!text || uploadedByPath.size === 0) return text
  return text.replace(
    /!\[([^\]]*)\]\((<[^>\n]+>|(?:[^()\n]|\([^()\n]*\))+)\)/g,
    (full, alt: string, rawPath: string) => {
      const uploadedUrl = uploadedByPath.get(normalizeImagePath(rawPath))
      return uploadedUrl ? `![${alt}](${uploadedUrl})` : full
    }
  )
}

function stripMarkdownImages(text: string | null): string | null {
  if (!text) return null
  const cleaned = text
    .replace(/[ \t]*!\[[^\]]*\]\((?:<[^>\n]+>|(?:[^()\n]|\([^()\n]*\))+)\)[ \t]*/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
  return cleaned || null
}

function hydrateStoredRow(raw: unknown): StagingRow | null {
  if (!raw || typeof raw !== "object") return null
  const candidate = raw as Partial<StagingRow>
  if (typeof candidate.id !== "string" || typeof candidate.filename !== "string") return null
  const reviewImagePaths = Array.isArray(candidate.reviewImagePaths) ? candidate.reviewImagePaths : []
  const storedMode = candidate.reviewImageMode
  const validMode: ReviewImageMode =
    storedMode === "none" || storedMode === "journal_review" || storedMode === "journal_entry" || storedMode === "gallery_split"
      ? storedMode
      : "none"
  const reviewImageMode: ReviewImageMode =
    reviewImagePaths.length > 0 && validMode === "none" ? "journal_review" : validMode
  return {
    ...(candidate as StagingRow),
    coverImagePath: typeof candidate.coverImagePath === "string" ? candidate.coverImagePath : null,
    galleryImagePaths: Array.isArray(candidate.galleryImagePaths) ? candidate.galleryImagePaths : [],
    galleryVideoPaths: Array.isArray(candidate.galleryVideoPaths) ? candidate.galleryVideoPaths : [],
    noteImagePaths: Array.isArray(candidate.noteImagePaths) ? candidate.noteImagePaths : [],
    reviewImagePaths,
    reviewImageMode,
    excludedImagePaths: Array.isArray(candidate.excludedImagePaths) ? candidate.excludedImagePaths : [],
  }
}

function LocalThumb({
  file,
  alt,
  className,
}: {
  file: File | undefined
  alt: string
  className?: string
}) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!file) {
      let active = true
      Promise.resolve().then(() => {
        if (active) setObjectUrl(null)
      })
      return () => {
        active = false
      }
    }
    const url = URL.createObjectURL(file)
    let active = true
    Promise.resolve().then(() => {
      if (active) setObjectUrl(url)
    })
    return () => {
      active = false
      URL.revokeObjectURL(url)
    }
  }, [file])

  if (!objectUrl || !file) return null
  if (getMediaKindFromPath(file.name) === "video") {
    return <video src={objectUrl} aria-label={alt} className={className} muted playsInline preload="metadata" />
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={objectUrl} alt={alt} className={className} />
  )
}

function buildRowWarnings(row: StagingRow, imageFiles: Map<string, File>): ImportWarning[] {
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
  const missingCount = collectRowMediaPaths(row).filter(
    (path) => !resolveMediaFile(imageFiles, path)
  ).length
  if (missingCount > 0) {
    list.push({
      code: "gallery_images_skipped",
      message:
        missingCount === 1
          ? "1 arquivo referenciado non se atopou na selección (non se importará)."
          : `${missingCount} arquivos referenciados non se atoparon na selección (non se importarán).`,
      rawValue: String(missingCount),
    })
  }
  return list
}

function hasBlockingOrReviewWarnings(row: StagingRow, imageFiles: Map<string, File>): boolean {
  return buildRowWarnings(row, imageFiles).some((w) => w.code !== "gallery_images_skipped")
}

export function ImportLimboClient({
  customPlatforms,
  stores,
  plans,
  companionSuggestions,
}: ImportLimboClientProps) {
  const { t } = useLanguage()
  const router = useRouter()

  const [rows, setRows] = useState<StagingRow[]>([])
  const [hydrated, setHydrated] = useState(false)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [filterTab, setFilterTab] = useState<FilterTab>("all")
  const [searchText, setSearchText] = useState("")
  const [imageFiles, setImageFiles] = useState<Map<string, File>>(() => new Map())
  const [importImages, setImportImages] = useState(true)
  const [unreferencedMediaPrompts, setUnreferencedMediaPrompts] = useState<UnreferencedMediaPrompt[]>([])

  // IGDB matching state
  const [matchingProgress, setMatchingProgress] = useState<{ done: number; total: number } | null>(null)

  // Manual IGDB search per expanded row
  const [manualQuery, setManualQuery] = useState("")
  const [manualResults, setManualResults] = useState<ImportIGDBCandidate[]>([])
  const [manualSearching, setManualSearching] = useState(false)
  const [manualError, setManualError] = useState<string | null>(null)

  // Import execution state
  const [uploadProgress, setUploadProgress] = useState<{ done: number; total: number } | null>(null)
  const [importingProgress, setImportingProgress] = useState<{ done: number; total: number } | null>(null)
  const [isRollingBack, setIsRollingBack] = useState(false)
  const [feedback, setFeedback] = useState<{ tone: "success" | "error" | "info"; text: string } | null>(null)
  const [invalidDateFields, setInvalidDateFields] = useState<ReadonlySet<string>>(() => new Set())

  const cancelMatchRef = useRef(false)
  const cancelImportRef = useRef(false)
  const uploadAbortRef = useRef<AbortController | null>(null)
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
            setRows(
              parsed
                .map(hydrateStoredRow)
                .filter((row): row is StagingRow => row !== null)
            )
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

  const queueUnreferencedMediaPrompts = (incomingMedia: Map<string, File>, targetRows: StagingRow[]) => {
    const referencedPaths = targetRows.flatMap(collectRowMediaPaths)
    const groups = findUnreferencedMediaByGame(
      Array.from(incomingMedia.keys()),
      referencedPaths,
      targetRows.map((row) => ({ id: row.id, title: row.title, filename: row.filename }))
    )
    if (groups.length === 0) return

    setUnreferencedMediaPrompts((previous) => {
      const pendingPaths = new Set(previous.flatMap((prompt) => prompt.paths))
      const additions = groups.flatMap((group) => {
        const row = targetRows.find((candidate) => candidate.id === group.gameId)
        const paths = group.paths.filter((path) => !pendingPaths.has(path))
        return row && paths.length > 0
          ? [{ gameId: group.gameId, title: row.title, paths }]
          : []
      })
      return [...previous, ...additions]
    })
  }

  const resolveUnreferencedMediaPrompt = (importToGallery: boolean) => {
    const prompt = unreferencedMediaPrompts[0]
    if (!prompt) return
    setRows((previous) => previous.map((row) => {
      if (row.id !== prompt.gameId) return row
      const galleryImagePaths = [...row.galleryImagePaths]
      const galleryVideoPaths = [...row.galleryVideoPaths]
      for (const path of prompt.paths) {
        const target = getMediaKindFromPath(path) === "video" ? galleryVideoPaths : galleryImagePaths
        if (!target.includes(path)) target.push(path)
      }
      return {
        ...row,
        galleryImagePaths,
        galleryVideoPaths,
        excludedImagePaths: importToGallery
          ? row.excludedImagePaths.filter((path) => !prompt.paths.includes(path))
          : Array.from(new Set([...row.excludedImagePaths, ...prompt.paths])),
      }
    }))
    setUnreferencedMediaPrompts((previous) => previous.slice(1))
  }

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return
    setFeedback(null)

    const allFiles = Array.from(fileList)
    const incomingImages = buildFolderMediaMap(allFiles)
    if (incomingImages.size > 0) {
      setImageFiles((prev) => {
        const next = new Map(prev)
        for (const [path, file] of incomingImages) next.set(path, file)
        return next
      })
      setImportImages(true)
    }

    const files = allFiles.filter(
      (f) => f.name.toLowerCase().endsWith(".md") && !f.name.startsWith(".")
    )

    if (files.length === 0) {
      if (incomingImages.size > 0) queueUnreferencedMediaPrompts(incomingImages, rows)
      setFeedback({
        tone: incomingImages.size > 0 ? "info" : "error",
        text:
          incomingImages.size > 0
            ? `Actualizáronse ${incomingImages.size} arquivos multimedia dispoñibles para o limbo.`
            : "Non se atopou ningún arquivo .md na selección.",
      })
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
      excludedImagePaths: [],
    }))

    const existingNames = new Set(rows.map((r) => r.filename))
    const deduped = newRows.filter((r) => !existingNames.has(r.filename))
    if (deduped.length === 0) {
      if (incomingImages.size > 0) queueUnreferencedMediaPrompts(incomingImages, rows)
      setFeedback({
        tone: "info",
        text:
          incomingImages.size > 0
            ? `Todos os arquivos .md xa estaban no limbo. Actualizáronse ${incomingImages.size} arquivos multimedia dispoñibles.`
            : "Todos os arquivos .md seleccionados xa estaban no limbo.",
      })
      return
    }

    if (incomingImages.size > 0) {
      queueUnreferencedMediaPrompts(incomingImages, [...rows, ...deduped])
      setFeedback({
        tone: "info",
        text: `Cargados ${deduped.length} arquivos .md · ${incomingImages.size} arquivos multimedia detectados na carpeta.`,
      })
    }

    setRows((prev) => [...prev, ...deduped])
    await runIGDBMatching(deduped)
  }

  const updateRow = (id: string, updater: (row: StagingRow) => StagingRow) => {
    setRows((prev) => prev.map((r) => (r.id === id ? updater(r) : r)))
  }

  const handleReviewModeChange = (rowId: string, mode: ReviewImageMode) => {
    updateRow(rowId, (row) => ({
      ...row,
      reviewImageMode: mode,
      warnings: row.warnings.filter((w) => w.code !== "review_has_images"),
    }))
  }

  const toggleExcludedImage = (rowId: string, path: string) => {
    updateRow(rowId, (row) => ({
      ...row,
      excludedImagePaths: row.excludedImagePaths.includes(path)
        ? row.excludedImagePaths.filter((p) => p !== path)
        : [...row.excludedImagePaths, path],
    }))
  }

  const restoreExcludedImages = (rowId: string) => {
    updateRow(rowId, (row) => ({ ...row, excludedImagePaths: [] }))
  }

  const handleDateValidityChange = (
    rowId: string,
    ptIndex: number,
    field: "startDate" | "endDate" | "purchaseDate" | "saleDate",
    valid: boolean
  ) => {
    const key = `${rowId}:${ptIndex}:${field}`
    setInvalidDateFields((prev) => {
      if (valid === prev.has(key)) return prev
      const next = new Set(prev)
      if (valid) next.delete(key)
      else next.add(key)
      return next
    })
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

  const handleCancelImport = () => {
    cancelImportRef.current = true
    uploadAbortRef.current?.abort()
  }

  const handleImportSelected = async () => {
    const selectedRows = rows.filter((r) => r.selected)
    if (selectedRows.length === 0) return

    const invalidDateRow = selectedRows.find((row) =>
      row.playthroughs.some(
        (pt, ptIndex) =>
          invalidDateFields.has(`${row.id}:${ptIndex}:startDate`) ||
          invalidDateFields.has(`${row.id}:${ptIndex}:endDate`) ||
          invalidDateFields.has(`${row.id}:${ptIndex}:purchaseDate`) ||
          invalidDateFields.has(`${row.id}:${ptIndex}:saleDate`) ||
          !isValidDateInput(pt.startDate, true) ||
          !isValidDateInput(pt.endDate, true) ||
          !isValidDateInput(pt.purchaseDate) ||
          !isValidDateInput(pt.saleDate) ||
          !isValidDateRange(pt.startDate, pt.endDate)
      )
    )
    if (invalidDateRow) {
      setFeedback({ tone: "error", text: "Hai datas inválidas ou fóra de orde. Corríxeas antes de importar." })
      return
    }

    cancelImportRef.current = false
    setFeedback(null)

    const uploadedUrls: string[] = []
    const createdEntryIds: string[] = []
    const createdLocalGameIds: string[] = []

    const performRollback = async (reason: string, tone: "info" | "error") => {
      if (uploadedUrls.length === 0 && createdEntryIds.length === 0 && createdLocalGameIds.length === 0) {
        setFeedback({ tone, text: reason })
        return
      }
      setIsRollingBack(true)
      const rollbackRes = await rollbackImportRun({
        entryIds: createdEntryIds,
        localGameIds: createdLocalGameIds,
        uploadedUrls,
      })
      setIsRollingBack(false)
      if (rollbackRes.success) {
        router.refresh()
        const cleanedParts = [
          rollbackRes.deletedEntries > 0 ? `${rollbackRes.deletedEntries} xogos revertidos` : null,
          rollbackRes.deletedFiles > 0 ? `${rollbackRes.deletedFiles} arquivos eliminados` : null,
        ].filter(Boolean)
        const suffix = cleanedParts.length > 0 ? ` (${cleanedParts.join(", ")}).` : "."
        setFeedback({ tone, text: `${reason} Non quedaron datos nin arquivos no servidor${suffix}` })
      } else {
        setFeedback({
          tone: "error",
          text: `${reason} ${rollbackRes.error ?? "Erro ao reverter os cambios."}`,
        })
      }
    }

    // 1. Collect every unique image needed by the selected rows and upload them (concurrency 4)
    const uploadPaths: string[] = []
    if (importImages) {
      const seenPaths = new Set<string>()
      for (const row of selectedRows) {
        if (row.alreadyInLibrary) continue
        for (const path of getRowUploadPaths(row, imageFiles)) {
          if (!seenPaths.has(path)) {
            seenPaths.add(path)
            uploadPaths.push(path)
          }
        }
      }
    }

    const uploadedByPath = new Map<string, string>()
    if (uploadPaths.length > 0) {
      setUploadProgress({ done: 0, total: uploadPaths.length })
      const controller = new AbortController()
      uploadAbortRef.current = controller
      let completed = 0
      let cursor = 0
      let uploadError: string | null = null

      const uploadWorker = async () => {
        while (!uploadError && !cancelImportRef.current) {
          const index = cursor++
          if (index >= uploadPaths.length) return
          const path = uploadPaths[index]
          const file = resolveMediaFile(imageFiles, path)
          if (!file) {
            completed++
            setUploadProgress({ done: completed, total: uploadPaths.length })
            continue
          }
          try {
            const prepared = getMediaKindFromPath(file.name) === "video"
              ? file
              : await prepareImageForUpload(file)
            if (cancelImportRef.current) return
            const formData = new FormData()
            formData.append("file", prepared)
            const response = await fetch("/api/import/upload-media", {
              method: "POST",
              body: formData,
              signal: controller.signal,
            })
            const data = (await response.json().catch(() => null)) as
              | { url?: string; error?: string }
              | null
            if (!response.ok || !data?.url) {
              throw new Error(data?.error || `HTTP ${response.status}`)
            }
            uploadedByPath.set(path, data.url)
            uploadedUrls.push(data.url)
          } catch (error) {
            if (cancelImportRef.current || (error instanceof DOMException && error.name === "AbortError")) {
              return
            }
            uploadError = `Non se puido subir "${path}": ${
              error instanceof Error ? error.message : "erro descoñecido"
            }.`
            controller.abort()
            return
          }
          completed++
          setUploadProgress({ done: completed, total: uploadPaths.length })
        }
      }

      await Promise.all(
        Array.from(
          { length: Math.min(MEDIA_UPLOAD_CONCURRENCY, uploadPaths.length) },
          () => uploadWorker()
        )
      )
      uploadAbortRef.current = null
      setUploadProgress(null)
      if (cancelImportRef.current) {
        await performRollback("Importación cancelada.", "info")
        return
      }
      if (uploadError) {
        await performRollback(uploadError, "error")
        return
      }
    }

    setImportingProgress({ done: 0, total: selectedRows.length })

    let totalImportedGames = 0
    let totalMergedGames = 0
    let totalSkippedGames = 0
    let totalPlaythroughs = 0
    let totalMedia = 0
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

    const buildPayload = (row: StagingRow): StagingImportGame => {
      const excluded = new Set(row.excludedImagePaths)
      const galleryUrls = importImages
        ? Array.from(
            new Set(
              getDisplayGalleryPaths(row)
                .filter((path) => !excluded.has(path))
                .map((path) => uploadedByPath.get(path))
                .filter((url): url is string => Boolean(url))
            )
          )
        : []
      const uploadedCoverUrl =
        importImages && !row.igdbGame && row.coverImagePath
          ? uploadedByPath.get(row.coverImagePath) ?? null
          : null

      const quickNotes = importImages
        ? rewriteMarkdownImagePaths(row.quickNotes, uploadedByPath)
        : row.quickNotes

      const hasMixedReview = row.reviewImagePaths.length > 0
      let journalReviewEntry: { content: string; isReview: boolean } | null = null
      let playthroughs = row.playthroughs

      if (
        hasMixedReview &&
        importImages &&
        (row.reviewImageMode === "journal_review" || row.reviewImageMode === "journal_entry")
      ) {
        const rawReview = row.playthroughs[0]?.review ?? ""
        const content = rewriteMarkdownImagePaths(rawReview, uploadedByPath)
        if (content.trim()) {
          journalReviewEntry = {
            content,
            isReview: row.reviewImageMode === "journal_review",
          }
          playthroughs = row.playthroughs.map((pt, idx) =>
            idx === 0 ? { ...pt, review: null } : pt
          )
        }
      } else if (hasMixedReview && (row.reviewImageMode === "gallery_split" || !importImages)) {
        playthroughs = row.playthroughs.map((pt, idx) =>
          idx === 0 ? { ...pt, review: stripMarkdownImages(pt.review) } : pt
        )
      }

      return {
        filename: row.filename,
        title: row.title,
        igdbGame: row.igdbGame,
        ownership: row.ownership,
        isFavorite: row.isFavorite,
        quickNotes,
        playthroughs,
        uploadedCoverUrl,
        uploadedGalleryUrls: galleryUrls,
        journalReviewEntry,
      }
    }

    let processed = 0
    for (const slice of batches) {
      if (cancelImportRef.current) break
      const payload = slice.map(buildPayload)

      const res = await importStagingGames(payload)
      if (!res.success) {
        failedError = res.error
        break
      }

      totalImportedGames += res.summary.importedGames
      totalMergedGames += res.summary.mergedGames
      totalSkippedGames += res.summary.skippedGames
      totalPlaythroughs += res.summary.importedPlaythroughs
      totalMedia += res.summary.importedMedia
      createdEntryIds.push(...res.summary.createdEntryIds)
      createdLocalGameIds.push(...res.summary.createdLocalGameIds)
      for (const r of slice) importedIds.add(r.id)

      processed += slice.length
      setImportingProgress({ done: processed, total: selectedRows.length })
    }

    setImportingProgress(null)

    if (cancelImportRef.current) {
      await performRollback("Importación cancelada.", "info")
      return
    }

    if (failedError) {
      await performRollback(failedError, "error")
      return
    }

    if (importedIds.size > 0) {
      setRows((prev) => prev.filter((r) => !importedIds.has(r.id)))
      router.refresh()
    }

    const parts = [
      `${totalImportedGames} xogos importados`,
      `${totalPlaythroughs} partidas`,
      totalMedia > 0 ? `${totalMedia} arquivos multimedia` : null,
      totalMergedGames > 0 ? `${totalMergedGames} fusionados` : null,
      totalSkippedGames > 0 ? `${totalSkippedGames} omitidos (xa na biblioteca)` : null,
    ].filter(Boolean)
    setFeedback({ tone: "success", text: parts.join(" · ") + "." })
  }

  const stats = useMemo(() => {
    let withWarnings = 0
    let ready = 0
    let selected = 0
    let imagesMissing = 0
    const seenPaths = new Set<string>()
    for (const r of rows) {
      if (hasBlockingOrReviewWarnings(r, imageFiles)) withWarnings++
      else ready++
      if (r.selected) selected++
      for (const path of collectRowMediaPaths(r)) {
        if (seenPaths.has(path)) continue
        seenPaths.add(path)
        if (!resolveMediaFile(imageFiles, path)) imagesMissing++
      }
    }
    return { total: rows.length, withWarnings, ready, selected, imagesMissing, imagesDetected: seenPaths.size }
  }, [rows, imageFiles])

  const filteredRows = useMemo(() => {
    const q = searchText.trim().toLowerCase()
    return rows.filter((r) => {
      if (filterTab === "warnings" && !hasBlockingOrReviewWarnings(r, imageFiles)) return false
      if (filterTab === "ready" && hasBlockingOrReviewWarnings(r, imageFiles)) return false
      if (q) {
        const hay = `${r.title} ${r.igdbGame?.title ?? ""} ${r.filename}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [rows, filterTab, searchText, imageFiles])

  const isBusy = Boolean(matchingProgress || uploadProgress || importingProgress || isRollingBack)
  const activeUnreferencedMediaPrompt = unreferencedMediaPrompts[0] ?? null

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
              Sube arquivos <code className="font-mono text-xs">.md</code> ou unha carpeta exportada de
              Bear (con imaxes e vídeos). Revísaos no limbo, resolve dúbidas e confirma a importación.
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

      {uploadProgress && (
        <AlertBanner tone="info">
          <div className="flex items-center justify-between gap-3 w-full">
            <span className="inline-flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
              <span>
                Subindo multimedia ({uploadProgress.done}/{uploadProgress.total})...
              </span>
            </span>
            <button
              type="button"
              onClick={handleCancelImport}
              className="text-xs font-semibold underline cursor-pointer shrink-0"
            >
              Cancelar
            </button>
          </div>
        </AlertBanner>
      )}

      {importingProgress && (
        <AlertBanner tone="info">
          <div className="flex items-center justify-between gap-3 w-full">
            <span className="inline-flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
              <span>
                Importando á biblioteca ({importingProgress.done}/{importingProgress.total})...
              </span>
            </span>
            <button
              type="button"
              onClick={handleCancelImport}
              className="text-xs font-semibold underline cursor-pointer shrink-0"
            >
              Cancelar
            </button>
          </div>
        </AlertBanner>
      )}

      {isRollingBack && (
        <AlertBanner tone="info">
          <span className="inline-flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
            <span>Revertendo cambios e eliminando arquivos subidos...</span>
          </span>
        </AlertBanner>
      )}

      {feedback && (
        <AlertBanner tone={feedback.tone}>{feedback.text}</AlertBanner>
      )}

      {stats.imagesMissing > 0 && (
        <AlertBanner tone="warning">
          <span className="inline-flex items-center gap-2">
            <ImageOff className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {imageFiles.size === 0
                ? `Hai ${stats.imagesMissing} arquivos multimedia detectados nos ficheiros que aínda non están cargados. Volve seleccionar a carpeta para recuperalos.`
                : `Faltan ${stats.imagesMissing} arquivos referenciados que non se atoparon na selección (non se importarán).`}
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
                <label
                  className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-surface-grouped border border-separator text-xs font-semibold text-foreground cursor-pointer select-none"
                  title="Subir e gardar os arquivos multimedia locais dos xogos importados"
                >
                  <input
                    type="checkbox"
                    checked={importImages}
                    disabled={isBusy}
                    onChange={(e) => setImportImages(e.target.checked)}
                    className="w-3.5 h-3.5 accent-primary rounded cursor-pointer"
                  />
                  <Images className="w-3.5 h-3.5 text-muted" aria-hidden="true" />
                  <span>Importar multimedia</span>
                  {imageFiles.size > 0 && (
                    <span className="font-mono text-[11px] text-muted">({imageFiles.size})</span>
                  )}
                </label>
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
                        selected: !hasBlockingOrReviewWarnings(r, imageFiles) && !r.alreadyInLibrary,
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
                    setImageFiles(new Map())
                    setUnreferencedMediaPrompts([])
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
              const allWarnings = buildRowWarnings(row, imageFiles)
              const reviewWarnings = allWarnings.filter((w) => w.code !== "gallery_images_skipped")
              const isExpanded = expandedId === row.id
              const firstPt = row.playthroughs[0]
              const rowImageStats = getRowMediaStats(row, imageFiles)
              const galleryPaths = getDisplayGalleryPaths(row)
              const excludedGalleryCount = galleryPaths.filter((p) => row.excludedImagePaths.includes(p)).length
              const localCoverFile =
                row.coverImagePath ? resolveMediaFile(imageFiles, row.coverImagePath) : undefined
              const reviewMode =
                row.reviewImageMode === "none" ? "journal_review" : row.reviewImageMode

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
                      ) : localCoverFile ? (
                        <LocalThumb
                          file={localCoverFile}
                          alt={row.title}
                          className="w-full h-full object-cover"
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
                        {row.playthroughs.length > 0 && (
                          <StatusBadge status={getEffectiveStatus(row.playthroughs)} size="xs" />
                        )}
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
                        {rowImageStats.total > 0 && (
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 text-[11px]",
                              rowImageStats.available === rowImageStats.total
                                ? "text-muted"
                                : "text-[#FFBE4D]"
                            )}
                            title={
                              rowImageStats.available === rowImageStats.total
                                ? "Imaxes detectadas e dispoñibles para importar"
                                : "Faltan ficheiros: volve seleccionar a carpeta para recuperar os arquivos multimedia"
                            }
                          >
                            {rowImageStats.available === rowImageStats.total ? (
                              <Images className="w-3 h-3" aria-hidden="true" />
                            ) : (
                              <ImageOff className="w-3 h-3" aria-hidden="true" />
                            )}
                            {rowImageStats.available === rowImageStats.total
                              ? `${rowImageStats.total} multimedia`
                              : rowImageStats.available === 0
                                ? `${rowImageStats.total} multimedia · sen ficheiros`
                                : `${rowImageStats.available}/${rowImageStats.total} multimedia`}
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

                      {/* Images panel: local cover / mixed review mode / gallery thumbnails */}
                      {(rowImageStats.total > 0 || row.reviewImagePaths.length > 0) && (
                        <div className="rounded-xl bg-surface border border-separator p-3.5 flex flex-col gap-3">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="text-xs font-semibold uppercase tracking-wider text-muted flex items-center gap-1.5">
                              <Images className="w-3.5 h-3.5 text-primary-text" aria-hidden="true" />
                              Multimedia ({rowImageStats.available}/{rowImageStats.total} dispoñibles)
                            </span>
                            {localCoverFile && (
                              <span className="text-[11px] text-muted">
                                Portada local{row.igdbGame ? " (só se queda como local)" : ""}
                              </span>
                            )}
                          </div>

                          {row.reviewImagePaths.length > 0 && (
                            <div className="flex flex-col gap-1.5">
                              <Select
                                label={`Críticas e comentarios con imaxes (${row.reviewImagePaths.length})`}
                                size="sm"
                                value={reviewMode}
                                onChange={(e) =>
                                  handleReviewModeChange(row.id, e.target.value as ReviewImageMode)
                                }
                              >
                                <option value="journal_review">Reseña ilustrada no diario</option>
                                <option value="journal_entry">Nota de diario con imaxes</option>
                                <option value="gallery_split">
                                  Separar: texto limpo + imaxes á galería
                                </option>
                              </Select>
                              <p className="text-[11px] text-muted">
                                {reviewMode === "journal_review"
                                  ? "Todo o texto e as imaxes da crítica gardaranse como unha reseña ilustrada no diario da partida."
                                  : reviewMode === "journal_entry"
                                    ? "Todo o texto e as imaxes da crítica gardaranse como unha nota do diario da partida."
                                    : "O texto limpo vai á reseña da partida e as imaxes á galería do xogo."}
                              </p>
                            </div>
                          )}

                          {galleryPaths.length > 0 && (
                            <div className="flex flex-col gap-1.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-mono uppercase tracking-wider text-muted">
                                  Galería ({galleryPaths.length - excludedGalleryCount}/{galleryPaths.length})
                                </span>
                                {excludedGalleryCount > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => restoreExcludedImages(row.id)}
                                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary-text hover:underline cursor-pointer"
                                  >
                                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                                    <span>Restablecer</span>
                                  </button>
                                )}
                              </div>
                              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                                {galleryPaths.map((path) => {
                                  const excluded = row.excludedImagePaths.includes(path)
                                  const file = resolveMediaFile(imageFiles, path)
                                  return (
                                    <div
                                      key={path}
                                      className={cn(
                                        "relative aspect-video rounded-lg overflow-hidden border bg-surface-grouped",
                                        excluded ? "border-separator opacity-45" : "border-separator"
                                      )}
                                      title={path}
                                    >
                                      {file ? (
                                        <LocalThumb
                                          file={file}
                                          alt={path}
                                          className="w-full h-full object-cover"
                                        />
                                      ) : (
                                        <div className="w-full h-full flex items-center justify-center text-label-tertiary">
                                          <ImageOff className="w-4 h-4" aria-hidden="true" />
                                        </div>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => toggleExcludedImage(row.id, path)}
                                        aria-label={excluded ? `Incluír ${path}` : `Excluír ${path}`}
                                        title={excluded ? "Incluír arquivo" : "Excluír arquivo"}
                                        className="absolute top-1 right-1 p-1 rounded-md bg-black/70 text-white hover:bg-black/90 cursor-pointer"
                                      >
                                        {excluded ? (
                                          <RotateCcw className="w-3 h-3" aria-hidden="true" />
                                        ) : (
                                          <EyeOff className="w-3 h-3" aria-hidden="true" />
                                        )}
                                      </button>
                                      {excluded && (
                                        <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/70 text-[9px] font-semibold text-white">
                                          Excluída
                                        </span>
                                      )}
                                    </div>
                                  )
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      )}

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
                                    companions: [],
                                    purchaseDate: null,
                                    purchasePrice: null,
                                    salePrice: null,
                                    saleDate: null,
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

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <DateInput
                                label={t("start_date_label")}
                                allowPartial
                                value={pt.startDate ?? ""}
                                onValidityChange={(valid) => handleDateValidityChange(row.id, ptIdx, "startDate", valid)}
                                onChange={(val) =>
                                  updatePlaythrough(row.id, ptIdx, {
                                    startDate: val || null,
                                  })
                                }
                              />
                              <DateInput
                                label={t("end_date_label")}
                                allowPartial
                                value={pt.endDate ?? ""}
                                onValidityChange={(valid) => handleDateValidityChange(row.id, ptIdx, "endDate", valid)}
                                onChange={(val) =>
                                  updatePlaythrough(row.id, ptIdx, {
                                    endDate: val || null,
                                  })
                                }
                              />
                            </div>

                            <CompanionInput
                              value={pt.companions ?? []}
                              suggestions={companionSuggestions}
                              onChange={(companions) =>
                                updatePlaythrough(row.id, ptIdx, { companions })
                              }
                            />

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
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
                              <DateInput
                                label="Data compra"
                                disabled={pt.includedInPlan}
                                value={pt.purchaseDate ?? ""}
                                onValidityChange={(valid) => handleDateValidityChange(row.id, ptIdx, "purchaseDate", valid)}
                                onChange={(val) =>
                                  updatePlaythrough(row.id, ptIdx, {
                                    purchaseDate: val || null,
                                  })
                                }
                              />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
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
                              <DateInput
                                label="Data venda"
                                disabled={pt.includedInPlan}
                                value={pt.saleDate ?? ""}
                                onValidityChange={(valid) => handleDateValidityChange(row.id, ptIdx, "saleDate", valid)}
                                onChange={(val) =>
                                  updatePlaythrough(row.id, ptIdx, {
                                    saleDate: val || null,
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

      <Modal
        open={Boolean(activeUnreferencedMediaPrompt)}
        onClose={() => resolveUnreferencedMediaPrompt(false)}
        title="Arquivos non referenciados"
      >
        {activeUnreferencedMediaPrompt && (
          <div className="p-5 flex flex-col gap-4">
            <p className="text-sm text-muted">
              Atopáronse {activeUnreferencedMediaPrompt.paths.length} arquivos de imaxe/vídeo sen referenciar para{' '}
              <strong className="text-foreground">{activeUnreferencedMediaPrompt.title}</strong>. Queres importalos directamente á galería?
            </p>
            <ul className="max-h-48 overflow-y-auto rounded-xl bg-surface-grouped border border-separator divide-y divide-separator">
              {activeUnreferencedMediaPrompt.paths.map((path) => (
                <li key={path} className="px-3 py-2 text-xs font-mono break-all">
                  {path}
                </li>
              ))}
            </ul>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => resolveUnreferencedMediaPrompt(false)}>
                Omitir
              </Button>
              <Button type="button" onClick={() => resolveUnreferencedMediaPrompt(true)}>
                Importar á galería
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </PageContainer>
  )
}
