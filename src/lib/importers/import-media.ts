export type ImportMediaKind = "image" | "video"

const IMAGE_FILE_RE = /\.(png|jpe?g|webp|gif|avif)$/i
const VIDEO_FILE_RE = /\.(mp4|webm|mov)$/i

export function getMediaKindFromPath(path: string): ImportMediaKind | null {
  if (IMAGE_FILE_RE.test(path)) return "image"
  if (VIDEO_FILE_RE.test(path)) return "video"
  return null
}

export function normalizeMediaPath(raw: string): string {
  let value = raw.trim()
  if (value.startsWith("<") && value.endsWith(">")) value = value.slice(1, -1)
  try {
    value = decodeURIComponent(value)
  } catch {
    // Keep malformed percent-encoding untouched
  }
  return value.replace(/\\/g, "/").replace(/^\.\//, "").normalize("NFC")
}

export function buildFolderMediaMap(allFiles: File[]): Map<string, File> {
  const map = new Map<string, File>()
  for (const file of allFiles) {
    if (file.name.startsWith(".") || !getMediaKindFromPath(file.name)) continue
    const relativePath = file.webkitRelativePath || file.name
    const segments = relativePath.split("/")
    const relative = segments.length > 1 ? segments.slice(1).join("/") : relativePath
    map.set(normalizeMediaPath(relative), file)
  }
  return map
}

function pathMatchesReference(candidatePath: string, referencePath: string): boolean {
  const candidate = normalizeMediaPath(candidatePath).toLowerCase()
  const reference = normalizeMediaPath(referencePath).toLowerCase()
  if (candidate === reference) return true
  if (candidate.endsWith(`/${reference}`)) return true
  return false
}

/**
 * Resolves a Markdown media reference against the selected folder map.
 * Supports exact paths, case-insensitive matches, nested folders (e.g. `Games/Zelda/clip.mp4`
 * matching `Zelda/clip.mp4`), and direct single-game folder selection (`file.webkitRelativePath`).
 */
export function resolveMediaFile(
  mediaFiles: Map<string, File>,
  mediaPath: string
): File | undefined {
  const normalized = normalizeMediaPath(mediaPath)
  const exact = mediaFiles.get(normalized)
  if (exact) return exact

  const lower = normalized.toLowerCase()
  let suffixMatch: File | undefined
  let suffixCount = 0

  for (const [key, file] of mediaFiles) {
    const keyLower = key.toLowerCase()
    if (keyLower === lower) return file
    const fullLower = file.webkitRelativePath
      ? normalizeMediaPath(file.webkitRelativePath).toLowerCase()
      : ""
    if (fullLower && (fullLower === lower || fullLower.endsWith(`/${lower}`))) {
      return file
    }
    if (keyLower.endsWith(`/${lower}`)) {
      suffixMatch = file
      suffixCount++
    }
  }

  return suffixCount === 1 ? suffixMatch : undefined
}

interface ImportMediaGame {
  id: string
  title: string
  filename: string
}

function normalizeLookupName(value: string): string {
  return value
    .replace(/\.md$/i, "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
}

export function findUnreferencedMediaByGame(
  mediaPaths: string[],
  referencedPaths: string[],
  games: ImportMediaGame[]
): { gameId: string; paths: string[] }[] {
  const normalizedRefs = referencedPaths.map(normalizeMediaPath)
  const groups = new Map<string, string[]>()

  for (const rawPath of mediaPaths) {
    const path = normalizeMediaPath(rawPath)
    if (normalizedRefs.some((ref) => pathMatchesReference(path, ref))) continue
    const segments = path.split("/")
    if (segments.length < 2) continue
    const folder = segments[segments.length - 2]
    if (!folder) continue
    const lookup = normalizeLookupName(folder)
    const matches = games.filter((game) =>
      [game.title, game.filename].some((name) => normalizeLookupName(name) === lookup)
    )
    if (matches.length !== 1) continue
    const gameId = matches[0].id
    const paths = groups.get(gameId) ?? []
    if (!paths.includes(path)) paths.push(path)
    groups.set(gameId, paths)
  }

  return Array.from(groups, ([gameId, paths]) => ({ gameId, paths }))
}
