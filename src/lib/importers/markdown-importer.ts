import type { OwnershipStatus } from "@generated/prisma/enums"
import type { LibraryStatusKey } from "@/lib/game-utils"
import { getMediaKindFromPath, normalizeMediaPath } from "@/lib/importers/import-media"
import { normalizeCompanionNames } from "@/lib/validation"

export type ImportWarningCode =
  | "ambiguous_status"
  | "unknown_platform"
  | "invalid_price"
  | "invalid_purchase_date"
  | "invalid_start_date"
  | "invalid_end_date"
  | "gallery_images_skipped"
  | "review_has_images"
  | "multiple_stores"
  | "multiple_playthroughs"
  | "igdb_uncertain"
  | "igdb_not_found"
  | "already_in_library"

export interface ImportWarning {
  code: ImportWarningCode
  message: string
  rawValue?: string
}

export interface ParsedPlaythrough {
  status: LibraryStatusKey
  platform: string
  rating: number | null
  startDate: string | null
  endDate: string | null
  companions: string[]
  purchaseDate: string | null
  purchasePrice: number | null
  salePrice: number | null
  saleDate: string | null
  storeName: string | null
  saleStoreName: string | null
  includedInPlan: boolean
  planName: string | null
  review: string | null
}

export type ReviewImageMode = "none" | "journal_review" | "journal_entry" | "gallery_split"

export interface ParsedMarkdownGame {
  filename: string
  format: "bear" | "yaml" | "plain"
  title: string
  searchQuery: string
  ownership: OwnershipStatus | null
  isFavorite: boolean
  quickNotes: string
  playthroughs: ParsedPlaythrough[]
  galleryMediaCount: number
  coverImagePath: string | null
  galleryImagePaths: string[]
  galleryVideoPaths: string[]
  noteImagePaths: string[]
  reviewImagePaths: string[]
  reviewImageMode: ReviewImageMode
  warnings: ImportWarning[]
}

const STATUS_ALIASES: Record<string, LibraryStatusKey> = {
  not_started: "NOT_STARTED",
  "sen comezar": "NOT_STARTED",
  "sem-começar": "NOT_STARTED",
  "sem-comecar": "NOT_STARTED",
  "sem começar": "NOT_STARTED",
  "por começar": "NOT_STARTED",
  "sin empezar": "NOT_STARTED",
  backlog: "NOT_STARTED",
  playing: "PLAYING",
  xogando: "PLAYING",
  jogando: "PLAYING",
  jugando: "PLAYING",
  casual: "CASUAL",
  on_hold: "ON_HOLD",
  pausado: "ON_HOLD",
  "en pausa": "ON_HOLD",
  "em pausa": "ON_HOLD",
  paused: "ON_HOLD",
  abandoned: "ABANDONED",
  abandonado: "ABANDONED",
  deixado: "ABANDONED",
  dropped: "ABANDONED",
  completed: "COMPLETED",
  completado: "COMPLETED",
  "concluído": "COMPLETED",
  finished: "COMPLETED",
  infinite: "INFINITE",
  infinito: "INFINITE",
  wish: "WISH",
  wishlist: "WISH",
  desexado: "WISH",
  desejado: "WISH",
}

const PLATFORM_ALIASES: Record<string, string> = {
  ps5: "PlayStation 5",
  "playstation 5": "PlayStation 5",
  ps4: "PlayStation 4",
  "playstation 4": "PlayStation 4",
  ps3: "PlayStation 3",
  "playstation 3": "PlayStation 3",
  ps2: "PlayStation 2",
  "playstation 2": "PlayStation 2",
  ps1: "PlayStation",
  psx: "PlayStation",
  psp: "PlayStation Portable",
  psvita: "PlayStation Vita",
  vita: "PlayStation Vita",
  android: "iOS / Android",
  ios: "iOS / Android",
  "ios / android": "iOS / Android",
  "ios/android": "iOS / Android",
  pc: "PC",
  switch: "Nintendo Switch",
  "nintendo switch": "Nintendo Switch",
  "switch 2": "Nintendo Switch 2",
  "switch-2": "Nintendo Switch 2",
  switch2: "Nintendo Switch 2",
  "nintendo switch 2": "Nintendo Switch 2",
  emulador: "Emulador",
  emulator: "Emulador",
  gba: "Game Boy Advance",
  "game boy advance": "Game Boy Advance",
  gbc: "Game Boy Color",
  gb: "Game Boy",
  nds: "Nintendo DS",
  ds: "Nintendo DS",
  "nintendo ds": "Nintendo DS",
  n3ds: "Nintendo 3DS",
  "3ds": "Nintendo 3DS",
  "nintendo 3ds": "Nintendo 3DS",
  n64: "Nintendo 64",
  "nintendo 64": "Nintendo 64",
  snes: "Super Nintendo",
  nes: "NES",
  wii: "Wii",
  wiiu: "Wii U",
  "wii-u": "Wii U",
  "steam-deck": "Steam Deck",
  steamdeck: "Steam Deck",
  "steam deck": "Steam Deck",
  xbox: "Xbox",
  "xbox-one": "Xbox One",
  xone: "Xbox One",
  "xbox-series": "Xbox Series X/S",
  xsx: "Xbox Series X/S",
}

const PLAN_ALIASES: Record<string, string> = {
  "ps-plus": "PlayStation Plus",
  psplus: "PlayStation Plus",
  "playstation-plus": "PlayStation Plus",
  "game-pass": "Game Pass",
  gamepass: "Game Pass",
  "ea-play": "EA Play",
  "nintendo-switch-online": "Nintendo Switch Online",
  "apple-arcade": "Apple Arcade",
  "ubisoft+": "Ubisoft+",
  netflix: "Netflix",
  "geforce-now": "GeForce Now",
}

const STORE_ALIASES: Record<string, string> = {
  "ps-store": "PS Store",
  "play-store": "Play Store",
  steam: "Steam",
  amazon: "Amazon",
  miravia: "Miravia",
  wallapop: "Wallapop",
  "f-droid": "F-Droid",
  fnac: "Fnac",
  mediamarkt: "MediaMarkt",
  "epic-games": "Epic Games Store",
  epic: "Epic Games Store",
  gog: "GOG",
  eshop: "Nintendo eShop",
  "nintendo-eshop": "Nintendo eShop",
  cex: "CeX",
  game: "GAME",
  vinted: "Vinted",
  ebay: "eBay",
  aliexpress: "AliExpress",
  carrefour: "Carrefour",
  "humble-bundle": "Humble Bundle",
  "xbox-store": "Xbox Store",
  "el-corte-ingles": "El Corte Inglés",
  "cash-converters": "Cash Converters",
}

const OWNERSHIP_ALIASES: Record<string, OwnershipStatus> = {
  "possuído": "OWNED",
  possuido: "OWNED",
  owned: "OWNED",
  "en propiedade": "OWNED",
  descarregado: "DOWNLOADED",
  descargado: "DOWNLOADED",
  downloaded: "DOWNLOADED",
  "empréstimo": "BORROWED",
  emprestimo: "BORROWED",
  "préstamo": "BORROWED",
  prestamo: "BORROWED",
  borrowed: "BORROWED",
  regalado: "GIFTED",
  agasallo: "GIFTED",
  oferecido: "GIFTED",
  gifted: "GIFTED",
  vendido: "SOLD",
  sold: "SOLD",
  "subscrición": "SUBSCRIPTION",
  "subscrição": "SUBSCRIPTION",
  subscription: "SUBSCRIPTION",
}

const OWNERSHIP_PRIORITY: Record<OwnershipStatus, number> = {
  SOLD: 6,
  BORROWED: 5,
  GIFTED: 4,
  OWNED: 3,
  DOWNLOADED: 2,
  SUBSCRIPTION: 1,
}

const ENGLISH_MONTHS: Record<string, string> = {
  january: "01",
  february: "02",
  march: "03",
  april: "04",
  may: "05",
  june: "06",
  july: "07",
  august: "08",
  september: "09",
  october: "10",
  november: "11",
  december: "12",
}

const TRAILING_PLATFORM_PARENS_RE = /\s*\((PC|PS5|PS4|PS3|PS2|Switch|Switch 2|Android|iOS|GBA|NDS|N3DS|N64|Xbox|Emulador)\)\s*$/i

/** Decodes and normalizes a relative image path from Markdown for lookup in the selected folder map. */
export function normalizeImagePath(raw: string): string {
  return normalizeMediaPath(raw)
}

const MD_MEDIA_RE = /(!?)\[[^\]]*\]\((<[^>\n]+>|(?:[^()\n]|\([^()\n]*\))+)\)/g

function isRemoteOrUploadedPath(path: string): boolean {
  return /^(https?:\/\/|data:|\/uploads\/)/i.test(path)
}

function extractMediaPaths(text: string): string[] {
  const paths: string[] = []
  const seen = new Set<string>()
  for (const match of text.matchAll(MD_MEDIA_RE)) {
    const isEmbed = match[1] === "!"
    const path = normalizeMediaPath(match[2])
    if (!path || isRemoteOrUploadedPath(path) || seen.has(path)) continue
    const kind = getMediaKindFromPath(path)
    // Images require `![...]`; videos are accepted from both `![...](...)` and Bear's `[...](...)` links.
    if (!isEmbed && kind !== "video") continue
    seen.add(path)
    paths.push(path)
  }
  return paths
}

function extractImagePaths(text: string): string[] {
  return extractMediaPaths(text).filter((path) => getMediaKindFromPath(path) !== "video")
}

function extractVideoPaths(text: string): string[] {
  return extractMediaPaths(text).filter((path) => getMediaKindFromPath(path) === "video")
}

function stripVideoEmbeds(text: string): string {
  return text
    .replace(
      /[ \t]*!?\[[^\]]*\]\((<[^>\n]+>|(?:[^()\n]|\([^()\n]*\))+)\)[ \t]*/g,
      (full, rawPath: string) =>
        getMediaKindFromPath(normalizeMediaPath(rawPath)) === "video" ? "" : full
    )
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}

function appendUniquePaths(target: string[], paths: string[]): void {
  const seen = new Set(target)
  for (const path of paths) {
    if (!seen.has(path)) {
      seen.add(path)
      target.push(path)
    }
  }
}

function hasReviewProse(text: string): boolean {
  for (const rawLine of text.split("\n")) {
    const withoutImages = rawLine
      .replace(/!\[[^\]]*\]\((?:<[^>\n]+>|(?:[^()\n]|\([^()\n]*\))+)\)/g, "")
      .trim()
    if (!withoutImages) continue
    if (/^#{1,6}\s+/.test(withoutImages)) continue
    if (/^<!--.*-->$/.test(withoutImages)) continue
    return true
  }
  return false
}

export function normalizePlatformName(raw: string): { name: string; unknown: boolean } {
  const cleaned = raw.trim().replace(/,+$/, "")
  const key = cleaned.toLowerCase()
  if (!cleaned || key === "desconhecida" || key === "descoñecida" || key === "unknown") {
    return { name: "PC", unknown: true }
  }
  const mapped = PLATFORM_ALIASES[key]
  if (mapped) return { name: mapped, unknown: false }
  return { name: cleaned.replace(/-/g, " "), unknown: false }
}

export function cleanSearchQuery(title: string): string {
  return title.replace(TRAILING_PLATFORM_PARENS_RE, "").trim() || title.trim()
}

function normalizeStatus(raw?: string): LibraryStatusKey | null {
  if (!raw) return null
  const key = raw.trim().toLowerCase()
  return STATUS_ALIASES[key] ?? null
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (year < 1950 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false
  }
  const d = new Date(Date.UTC(year, month - 1, day))
  return (
    d.getUTCFullYear() === year &&
    d.getUTCMonth() === month - 1 &&
    d.getUTCDate() === day
  )
}

export function parseFlexibleDate(raw: string | null | undefined): {
  value: string | null
  invalidRaw?: string
} {
  const trimmed = raw?.trim()
  if (!trimmed) return { value: null }

  // YYYY-MM-DD
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed)
  if (isoMatch) {
    const [, y, m, d] = isoMatch
    if (isValidCalendarDate(Number(y), Number(m), Number(d))) {
      return { value: `${y}-${m}-${d}` }
    }
    return { value: null, invalidRaw: trimmed }
  }

  // DD/MM/YYYY or D/M/YYYY
  const dmyMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(trimmed)
  if (dmyMatch) {
    const d = Number(dmyMatch[1])
    const m = Number(dmyMatch[2])
    const y = Number(dmyMatch[3])
    if (isValidCalendarDate(y, m, d)) {
      return { value: `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}` }
    }
    return { value: null, invalidRaw: trimmed }
  }

  // English Month DD, YYYY (e.g. "June 24, 2021")
  const engMatch = /^([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})$/.exec(trimmed)
  if (engMatch) {
    const month = ENGLISH_MONTHS[engMatch[1].toLowerCase()]
    const d = Number(engMatch[2])
    const y = Number(engMatch[3])
    if (month && isValidCalendarDate(y, Number(month), d)) {
      return { value: `${y}-${month}-${String(d).padStart(2, "0")}` }
    }
    return { value: null, invalidRaw: trimmed }
  }

  // Partial YYYY-MM or YYYY-MM-..
  const ymMatch = /^(\d{4})-(0[1-9]|1[0-2])(?:-\.+)?$/.exec(trimmed)
  if (ymMatch) {
    return { value: `${ymMatch[1]}-${ymMatch[2]}` }
  }

  // Year only YYYY
  const yMatch = /^(\d{4})$/.exec(trimmed)
  if (yMatch) {
    const y = Number(yMatch[1])
    if (y >= 1950 && y <= 2100) return { value: yMatch[1] }
  }

  return { value: null, invalidRaw: trimmed }
}

export function parseBearPrice(raw: string | null | undefined): {
  purchasePrice: number | null
  salePrice: number | null
  invalidRaw?: string
} {
  const trimmed = raw?.trim()
  if (!trimmed) return { purchasePrice: null, salePrice: null }

  // Pattern: "29.95 - 15 = 15€", "0 - 25", "3.49 - 6 = -2.51€ (ganhados)"
  const diffMatch = /^(\d+(?:[.,]\d+)?)\s*€?\s*-\s*(\d+(?:[.,]\d+)?)\s*€?(?:\s*=.*)?$/.exec(trimmed)
  if (diffMatch) {
    const buy = Number.parseFloat(diffMatch[1].replace(",", "."))
    const sell = Number.parseFloat(diffMatch[2].replace(",", "."))
    if (Number.isFinite(buy) && buy >= 0 && Number.isFinite(sell) && sell >= 0) {
      return {
        purchasePrice: Math.round(buy * 100) / 100,
        salePrice: Math.round(sell * 100) / 100,
      }
    }
  }

  // Simple numeric price: "17.49", "0", "14,99 €"
  const simpleMatch = /^(\d+(?:[.,]\d+)?)\s*€?$/.exec(trimmed)
  if (simpleMatch) {
    const val = Number.parseFloat(simpleMatch[1].replace(",", "."))
    if (Number.isFinite(val) && val >= 0) {
      return { purchasePrice: Math.round(val * 100) / 100, salePrice: null }
    }
  }

  return { purchasePrice: null, salePrice: null, invalidRaw: trimmed }
}

function parseFrontmatter(source: string): { hasFrontmatter: boolean; meta: Record<string, string>; body: string } {
  const normalized = source.replace(/\r\n/g, "\n")
  if (!normalized.startsWith("---\n")) {
    return { hasFrontmatter: false, meta: {}, body: normalized.trim() }
  }
  const endIdx = normalized.indexOf("\n---\n", 4)
  if (endIdx === -1) {
    return { hasFrontmatter: false, meta: {}, body: normalized.trim() }
  }
  const yamlBlock = normalized.slice(4, endIdx)
  const body = normalized.slice(endIdx + 5).trim()
  const meta: Record<string, string> = {}

  for (const line of yamlBlock.split("\n")) {
    const colon = line.indexOf(":")
    if (colon <= 0) continue
    const key = line.slice(0, colon).trim().toLowerCase()
    const rawVal = line.slice(colon + 1).trim().replace(/^["']|["']$/g, "")
    if (key && rawVal) meta[key] = rawVal
  }
  return { hasFrontmatter: true, meta, body }
}

function isBearMarkdown(source: string): boolean {
  return (
    /#Videojogos\//i.test(source) ||
    /#Ano\//i.test(source) ||
    /^##\s+Dados\s*$/mi.test(source) ||
    /^-\s+Pre[çc]o\b/mi.test(source)
  )
}

function resolveStatusList(
  statuses: LibraryStatusKey[],
  warnings: ImportWarning[]
): LibraryStatusKey {
  const unique = Array.from(new Set(statuses))
  if (unique.length === 0) return "NOT_STARTED"
  if (unique.length === 1) return unique[0]

  // Agreed rule: Completado + Infinito -> INFINITE
  if (unique.length === 2 && unique.includes("COMPLETED") && unique.includes("INFINITE")) {
    return "INFINITE"
  }

  // Agreed rule: Abandonado + Infinito -> ABANDONED with warning
  if (unique.length === 2 && unique.includes("ABANDONED") && unique.includes("INFINITE")) {
    warnings.push({
      code: "ambiguous_status",
      message: "Varios estados detectados (Abandonado + Infinito). Revisar.",
      rawValue: unique.join(" + "),
    })
    return "ABANDONED"
  }

  warnings.push({
    code: "ambiguous_status",
    message: `Varios estados detectados (${unique.join(", ")}). Revisar.`,
    rawValue: unique.join(" + "),
  })
  return unique[0]
}

function parseBearFile(filename: string, normalized: string): ParsedMarkdownGame {
  const warnings: ImportWarning[] = []
  const lines = normalized.split("\n")

  // First H1 heading is the game title
  const fallbackTitle = filename.replace(/\.md$/i, "").replace(/[-_]+/g, " ").trim()
  let titleLineIdx = -1
  let title = fallbackTitle || "Xogo sen título"
  for (let i = 0; i < lines.length; i++) {
    const m = /^#\s+(.+)$/.exec(lines[i].trim())
    if (m) {
      title = m[1].trim()
      titleLineIdx = i
      break
    }
  }

  // Split document into named H2 sections (plus the header/metadata block before known content sections)
  type SectionKey = "meta" | "notes" | "review" | "gallery" | "extra"
  const buckets: Record<SectionKey, string[]> = {
    meta: [],
    notes: [],
    review: [],
    gallery: [],
    extra: [],
  }

  let currentSection: SectionKey = "meta"
  for (let i = 0; i < lines.length; i++) {
    if (i === titleLineIdx) continue
    const line = lines[i]
    const trimmed = line.trim()

    const h2 = /^##\s+(.+)$/.exec(trimmed)
    if (h2) {
      const heading = h2[1].trim().toLowerCase()
      if (heading === "dados" || heading.startsWith("![")) {
        currentSection = "meta"
        if (heading.startsWith("![")) buckets.meta.push(line)
        continue
      }
      if (heading.startsWith("anota")) {
        currentSection = "notes"
        continue
      }
      if (heading.startsWith("crític") || heading.startsWith("critic") || heading.startsWith("critér") || heading.startsWith("criter")) {
        currentSection = "review"
        continue
      }
      if (heading.startsWith("galeria") || heading.startsWith("galería")) {
        currentSection = "gallery"
        continue
      }
      // Unknown H2 (e.g. "## Season 2" in EA FC 26) -> preserve in extra notes
      currentSection = "extra"
      buckets.extra.push(line)
      continue
    }

    // Secondary H1 after metadata (e.g. "# Ordes" in EA FC 26) -> preserve in extra notes
    if (currentSection === "meta" && /^#\s+/.test(trimmed)) {
      currentSection = "extra"
      buckets.extra.push(line)
      continue
    }

    buckets[currentSection].push(line)
  }

  // Parse metadata block (tags + key: value bullets)
  const rawPlatforms: string[] = []
  const rawStatuses: LibraryStatusKey[] = []
  const ratings: number[] = []
  const years: number[] = []
  const ownerships: OwnershipStatus[] = []
  const stores: string[] = []
  let includedInPlan = false
  let planName: string | null = null
  let isFavorite = false

  let rawPrice: string | null = null
  let rawPurchaseDate: string | null = null
  let rawSaleDate: string | null = null
  let rawStartDate: string | null = null
  let rawEndDate: string | null = null
  const rawCompanions: string[] = []

  for (const line of buckets.meta) {
    const s = line.trim()
    if (!s) continue

    // Extract Bear tags in metadata lines (either "- #..." or bare "#Videojogos/...")
    if (s.startsWith("- #") || s.startsWith("#Videojogos") || s.startsWith("#Ano")) {
      const tags = s.match(/(?<!\S)#[^\s]+/g) ?? []
      for (const rawTag of tags) {
        const tag = rawTag.replace(/,+$/, "")
        const parts = tag.split("/")
        const root = parts[0].toLowerCase()

        if (root === "#ano") {
          const yVal = (parts[1] ?? "").trim()
          if (/^\d{4}$/.test(yVal)) {
            const yNum = Number(yVal)
            if (yNum >= 1950 && yNum <= 2100) years.push(yNum)
          }
          continue
        }

        if (root !== "#videojogos") continue
        const category = (parts[1] ?? "").toLowerCase()
        const value = parts.slice(2).join("/").trim()

        if (category === "favoritos") {
          isFavorite = true
        } else if (category === "consola" && value) {
          rawPlatforms.push(value)
        } else if (category === "estado" && value) {
          const st = normalizeStatus(value)
          if (st) rawStatuses.push(st)
        } else if (category === "valoração" || category === "valoracao") {
          if (value && value.toLowerCase() !== "sem-valorar") {
            const num = Number.parseFloat(value.replace(",", "."))
            if (Number.isFinite(num) && num >= 1 && num <= 5) {
              ratings.push(Math.round(num))
            }
          }
        } else if (category === "possesão" || category === "possesao") {
          if (!value) continue
          const key = value.toLowerCase()
          if (key === "sem-indicar") continue
          if (PLAN_ALIASES[key]) {
            includedInPlan = true
            planName = PLAN_ALIASES[key]
          } else if (STORE_ALIASES[key]) {
            stores.push(STORE_ALIASES[key])
          } else if (OWNERSHIP_ALIASES[key]) {
            ownerships.push(OWNERSHIP_ALIASES[key])
          }
        }
        // #Videojogos/Tags/... intentionally ignored per user preference
      }
      continue
    }

    // Key: value metadata bullets
    if (s.startsWith("- ")) {
      const body = s.slice(2)
      const colonIdx = body.indexOf(":")
      if (colonIdx > 0) {
        const key = body.slice(0, colonIdx).trim().toLowerCase()
        const val = body.slice(colonIdx + 1).trim()
        if (key.startsWith("preço") || key.startsWith("preco")) {
          rawPrice = val || null
        } else if (key === "data de compra") {
          rawPurchaseDate = val || null
        } else if (key === "data de venda" || key === "data de venta") {
          rawSaleDate = val || null
        } else if (key === "data de início" || key === "data de inicio" || key === "datas de início" || key === "datas de inicio") {
          rawStartDate = val || null
        } else if (key === "data de fim") {
          rawEndDate = val || null
        } else if (
          key === "compañía" ||
          key === "compañia" ||
          key === "companhia" ||
          key === "companions" ||
          key === "con" ||
          key === "com"
        ) {
          if (val) rawCompanions.push(val)
        }
      }
    }
  }

  // Platforms: apply Consola + Emulador collapse rule
  const normalizedPlatforms: string[] = []
  for (const rp of rawPlatforms) {
    const { name, unknown } = normalizePlatformName(rp)
    if (unknown) {
      warnings.push({
        code: "unknown_platform",
        message: `Plataforma descoñecida ("${rp}"). Asignouse PC por defecto.`,
        rawValue: rp,
      })
    }
    if (!normalizedPlatforms.includes(name)) {
      normalizedPlatforms.push(name)
    }
  }

  let effectivePlatforms: string[]
  if (normalizedPlatforms.length === 0) {
    effectivePlatforms = ["PC"]
  } else if (normalizedPlatforms.includes("Emulador") && normalizedPlatforms.length > 1) {
    // Agreed rule: Consola + Emulador -> single playthrough on Emulador
    effectivePlatforms = ["Emulador"]
  } else {
    effectivePlatforms = normalizedPlatforms
  }

  // Status
  const status = resolveStatusList(rawStatuses, warnings)

  // Price
  const priceParsed = parseBearPrice(rawPrice)
  if (priceParsed.invalidRaw) {
    warnings.push({
      code: "invalid_price",
      message: `Prezo non recoñecido: "${priceParsed.invalidRaw}".`,
      rawValue: priceParsed.invalidRaw,
    })
  }

  // Ownership resolution
  const uniqueOwnerships = Array.from(new Set(ownerships))
  let ownership: OwnershipStatus | null = null
  if (uniqueOwnerships.length > 0) {
    uniqueOwnerships.sort((a, b) => OWNERSHIP_PRIORITY[b] - OWNERSHIP_PRIORITY[a])
    ownership = uniqueOwnerships[0]
  } else if (includedInPlan) {
    ownership = "SUBSCRIPTION"
  }
  if (priceParsed.salePrice !== null && priceParsed.salePrice > 0 && (!ownership || ownership === "OWNED")) {
    ownership = "SOLD"
  }

  // Stores
  const uniqueStores = Array.from(new Set(stores))
  const storeName: string | null = uniqueStores[0] ?? null
  let saleStoreName: string | null = null
  if (uniqueStores.length >= 2) {
    if (ownership === "SOLD" || priceParsed.salePrice !== null) {
      saleStoreName = uniqueStores[1]
    }
    warnings.push({
      code: "multiple_stores",
      message: `Varias tendas detectadas (${uniqueStores.join(", ")}). Revisa cal é compra/venda.`,
      rawValue: uniqueStores.join(", "),
    })
  }

  // Dates + #Ano fallback
  const purchaseDateParsed = parseFlexibleDate(rawPurchaseDate)
  if (purchaseDateParsed.invalidRaw) {
    warnings.push({
      code: "invalid_purchase_date",
      message: `Data de compra dubidosa: "${purchaseDateParsed.invalidRaw}".`,
      rawValue: purchaseDateParsed.invalidRaw,
    })
  }

  const saleDateParsed = parseFlexibleDate(rawSaleDate)
  const companions = normalizeCompanionNames(rawCompanions)

  const startDateParsed = parseFlexibleDate(rawStartDate)
  if (startDateParsed.invalidRaw) {
    warnings.push({
      code: "invalid_start_date",
      message: `Data de inicio dubidosa: "${startDateParsed.invalidRaw}".`,
      rawValue: startDateParsed.invalidRaw,
    })
  }

  const endDateParsed = parseFlexibleDate(rawEndDate)
  if (endDateParsed.invalidRaw) {
    warnings.push({
      code: "invalid_end_date",
      message: `Data de fin dubidosa: "${endDateParsed.invalidRaw}".`,
      rawValue: endDateParsed.invalidRaw,
    })
  }

  const sortedYears = Array.from(new Set(years)).sort((a, b) => a - b)
  let startDate = startDateParsed.value
  let endDate = endDateParsed.value
  if (!startDate && !startDateParsed.invalidRaw && sortedYears.length > 0) {
    startDate = String(sortedYears[0])
  }
  if (
    !endDate &&
    !endDateParsed.invalidRaw &&
    sortedYears.length > 0 &&
    (status === "COMPLETED" || status === "ABANDONED")
  ) {
    endDate = String(sortedYears[sortedYears.length - 1])
  }

  // Text sections
  const notesParts = [buckets.notes.join("\n").trim(), buckets.extra.join("\n").trim()].filter(Boolean)
  const rawQuickNotes = notesParts.join("\n\n")
  const quickNotes = stripVideoEmbeds(rawQuickNotes)

  // Image and video references (decoded + deduplicated relative paths)
  const metaText = buckets.meta.join("\n")
  const coverImagePath = extractImagePaths(metaText)[0] ?? null
  const galleryVideoPaths = extractVideoPaths(metaText)
  const galleryImagePaths = extractImagePaths(buckets.gallery.join("\n"))
  appendUniquePaths(galleryVideoPaths, extractVideoPaths(buckets.gallery.join("\n")))
  appendUniquePaths(galleryVideoPaths, extractVideoPaths(rawQuickNotes))
  const noteImagePaths = extractImagePaths(quickNotes)
  const rawReviewText = buckets.review.join("\n").trim()
  appendUniquePaths(galleryVideoPaths, extractVideoPaths(rawReviewText))
  const reviewRaw = stripVideoEmbeds(rawReviewText)
  const reviewImages = extractImagePaths(reviewRaw)
  let review: string | null = reviewRaw || null
  let reviewImagePaths: string[] = []
  let reviewImageMode: ReviewImageMode = "none"

  if (reviewImages.length > 0) {
    if (hasReviewProse(reviewRaw)) {
      reviewImageMode = "journal_review"
      reviewImagePaths = reviewImages
      warnings.push({
        code: "review_has_images",
        message:
          reviewImages.length === 1
            ? "A crítica contén 1 imaxe ademais de texto. Confirma se é unha reseña ilustrada ou sepáraa na galería."
            : `A crítica contén ${reviewImages.length} imaxes ademais de texto. Confirma se é unha reseña ilustrada ou sepáraas na galería.`,
        rawValue: String(reviewImages.length),
      })
    } else {
      appendUniquePaths(galleryImagePaths, reviewImages)
      review = null
    }
  }

  const galleryMediaCount = galleryImagePaths.length + galleryVideoPaths.length

  // Playthroughs: 2+ real consoles or 2+ ratings -> multiple playthroughs
  const playthroughCount = Math.max(effectivePlatforms.length, ratings.length, 1)
  if (playthroughCount > 1) {
    warnings.push({
      code: "multiple_playthroughs",
      message: `Xeráronse ${playthroughCount} partidas (${effectivePlatforms.join(" / ")}). Revisa os detalles de cada unha.`,
    })
  }

  const playthroughs: ParsedPlaythrough[] = Array.from({ length: playthroughCount }, (_, idx) => ({
    status,
    platform: effectivePlatforms[idx] ?? effectivePlatforms[effectivePlatforms.length - 1] ?? "PC",
    rating: ratings[idx] ?? (ratings.length === 1 ? ratings[0] : null),
    startDate,
    endDate,
    companions: idx === 0 ? companions : [],
    purchaseDate: idx === 0 ? purchaseDateParsed.value : null,
    purchasePrice: idx === 0 ? priceParsed.purchasePrice : null,
    salePrice: idx === 0 ? priceParsed.salePrice : null,
    saleDate: idx === 0 ? saleDateParsed.value : null,
    storeName: idx === 0 ? storeName : null,
    saleStoreName: idx === 0 ? saleStoreName : null,
    includedInPlan: idx === 0 ? includedInPlan : false,
    planName: idx === 0 ? planName : null,
    review: idx === 0 ? review : null,
  }))

  return {
    filename,
    format: "bear",
    title,
    searchQuery: cleanSearchQuery(title),
    ownership,
    isFavorite,
    quickNotes,
    playthroughs,
    galleryMediaCount,
    coverImagePath,
    galleryImagePaths,
    galleryVideoPaths,
    noteImagePaths,
    reviewImagePaths,
    reviewImageMode,
    warnings,
  }
}

/**
 * Parses a Markdown file (Bear note format or YAML frontmatter) into a structured
 * game import item with explicit warnings for any ambiguous/unparseable data.
 */
export function parseMarkdownGameFile(filename: string, content: string): ParsedMarkdownGame {
  const normalized = content.replace(/\r\n/g, "\n")
  const { hasFrontmatter, meta, body } = parseFrontmatter(normalized)

  if (!hasFrontmatter && isBearMarkdown(normalized)) {
    return parseBearFile(filename, normalized)
  }

  const warnings: ImportWarning[] = []
  const headingMatch = /^#\s+(.+)$/m.exec(body)
  const fallbackTitle = filename.replace(/\.md$/i, "").replace(/[-_]+/g, " ").trim()
  const title = meta.title || meta.name || headingMatch?.[1]?.trim() || fallbackTitle || "Xogo sen título"

  const ratingNum = meta.rating ? Number.parseFloat(meta.rating.replace(",", ".")) : NaN
  const rating =
    Number.isFinite(ratingNum) && ratingNum >= 1 && ratingNum <= 5
      ? Math.round(ratingNum)
      : null

  const priceRaw = meta.price || meta.purchaseprice || meta.purchase_price
  const priceParsed = parseBearPrice(priceRaw)
  if (priceParsed.invalidRaw) {
    warnings.push({
      code: "invalid_price",
      message: `Prezo non recoñecido: "${priceParsed.invalidRaw}".`,
      rawValue: priceParsed.invalidRaw,
    })
  }

  const favRaw = (meta.favorite || meta.isfavorite || meta.is_favorite || "").toLowerCase()
  const isFavorite = favRaw === "true" || favRaw === "1" || favRaw === "si" || favRaw === "yes"

  const platformRaw = meta.platform || meta.plataforma || "PC"
  const { name: platform } = normalizePlatformName(platformRaw)

  const ownershipRaw = (meta.ownership || meta.posesion || meta.possesao || "").toLowerCase()
  const ownership = OWNERSHIP_ALIASES[ownershipRaw] ?? null

  const startParsed = parseFlexibleDate(meta.startdate || meta.start_date || meta.inicio)
  const endParsed = parseFlexibleDate(meta.enddate || meta.end_date || meta.fin)
  const purchaseParsed = parseFlexibleDate(meta.purchasedate || meta.purchase_date || meta.compra)
  const saleDateParsed = parseFlexibleDate(meta.saledate || meta.sale_date || meta.venda || meta.venta)

  const salePriceRaw = meta.saleprice || meta.sale_price
  const salePriceNum = salePriceRaw ? Number.parseFloat(salePriceRaw.replace(",", ".")) : NaN
  const salePrice =
    priceParsed.salePrice ?? (Number.isFinite(salePriceNum) && salePriceNum >= 0 ? salePriceNum : null)

  const planName = meta.plan?.trim() || null
  const includedInPlanRaw = (meta.includedinplan || meta.included_in_plan || "").toLowerCase()
  const includedInPlan =
    Boolean(planName) ||
    includedInPlanRaw === "true" ||
    includedInPlanRaw === "1" ||
    includedInPlanRaw === "si" ||
    includedInPlanRaw === "yes"

  const companions = normalizeCompanionNames(
    meta.companions || meta.compania || meta.compañia || meta.compañía || meta.companhia || meta.with
  )

  return {
    filename,
    format: hasFrontmatter ? "yaml" : "plain",
    title,
    searchQuery: cleanSearchQuery(title),
    ownership,
    isFavorite,
    quickNotes: stripVideoEmbeds(body),
    playthroughs: [
      {
        status: normalizeStatus(meta.status || meta.estado) ?? "NOT_STARTED",
        platform,
        rating,
        startDate: startParsed.value,
        endDate: endParsed.value,
        companions,
        purchaseDate: purchaseParsed.value,
        purchasePrice: priceParsed.purchasePrice,
        salePrice,
        saleDate: saleDateParsed.value,
        storeName: meta.store || meta.tenda || meta.tienda || null,
        saleStoreName: meta.salestore || meta.sale_store || meta.tenda_venda || meta.tienda_venta || null,
        includedInPlan,
        planName,
        review: meta.review || null,
      },
    ],
    galleryMediaCount: extractVideoPaths(body).length,
    coverImagePath: null,
    galleryImagePaths: [],
    galleryVideoPaths: extractVideoPaths(body),
    noteImagePaths: extractImagePaths(body),
    reviewImagePaths: [],
    reviewImageMode: "none",
    warnings,
  }
}
