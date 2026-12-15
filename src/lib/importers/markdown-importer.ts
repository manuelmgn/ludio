import type { LibraryStatusKey } from "@/lib/game-utils"

export interface ParsedMarkdownGame {
  filename: string
  title: string
  status: LibraryStatusKey
  platform: string
  rating: number | null
  startDate: string | null
  endDate: string | null
  purchasePrice: number | null
  storeName: string | null
  isFavorite: boolean
  notes: string
}

const STATUS_ALIASES: Record<string, LibraryStatusKey> = {
  not_started: "NOT_STARTED",
  "sen comezar": "NOT_STARTED",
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

function normalizeStatus(raw?: string): LibraryStatusKey {
  if (!raw) return "NOT_STARTED"
  const key = raw.trim().toLowerCase()
  return STATUS_ALIASES[key] ?? "NOT_STARTED"
}

function parseFrontmatter(source: string): { meta: Record<string, string>; body: string } {
  const normalized = source.replace(/\r\n/g, "\n")
  if (!normalized.startsWith("---\n")) {
    return { meta: {}, body: normalized.trim() }
  }
  const endIdx = normalized.indexOf("\n---\n", 4)
  if (endIdx === -1) {
    return { meta: {}, body: normalized.trim() }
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
  return { meta, body }
}

/**
 * Parses a Markdown file (with optional YAML frontmatter) into a structured game import item.
 * Keeps the mapping modular so future user formats can be plugged in easily.
 */
export function parseMarkdownGameFile(filename: string, content: string): ParsedMarkdownGame {
  const { meta, body } = parseFrontmatter(content)

  const headingMatch = /^#\s+(.+)$/m.exec(body)
  const fallbackTitle = filename.replace(/\.md$/i, "").replace(/[-_]+/g, " ").trim()
  const title = meta.title || meta.name || headingMatch?.[1]?.trim() || fallbackTitle || "Xogo sen título"

  const ratingNum = meta.rating ? Number.parseFloat(meta.rating.replace(",", ".")) : NaN
  const rating =
    Number.isFinite(ratingNum) && ratingNum >= 1 && ratingNum <= 5
      ? Math.round(ratingNum)
      : null

  const priceRaw = meta.price || meta.purchaseprice || meta.purchase_price
  const priceNum = priceRaw ? Number.parseFloat(priceRaw.replace(/[^\d.,]/g, "").replace(",", ".")) : NaN
  const purchasePrice = Number.isFinite(priceNum) && priceNum >= 0 ? priceNum : null

  const favRaw = (meta.favorite || meta.isfavorite || meta.is_favorite || "").toLowerCase()
  const isFavorite = favRaw === "true" || favRaw === "1" || favRaw === "si" || favRaw === "yes"

  return {
    filename,
    title,
    status: normalizeStatus(meta.status || meta.estado),
    platform: meta.platform || meta.plataforma || "PC",
    rating,
    startDate: meta.startdate || meta.start_date || meta.inicio || null,
    endDate: meta.enddate || meta.end_date || meta.fin || null,
    purchasePrice,
    storeName: meta.store || meta.tenda || meta.tienda || null,
    isFavorite,
    notes: body,
  }
}
