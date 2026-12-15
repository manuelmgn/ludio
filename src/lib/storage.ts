import crypto from "crypto"
import fs from "fs"
import path from "path"

const UPLOADS_DIR = path.join(process.cwd(), "public", "uploads")
const MAX_IMAGE_FILE_SIZE_BYTES = 5 * 1024 * 1024
const MAX_VIDEO_FILE_SIZE_BYTES = 100 * 1024 * 1024

interface AllowedMediaType {
  kind: "image" | "video"
  ext: string
  sniff: (buffer: Buffer) => boolean
}

const ALLOWED_IMAGE_TYPES: Record<string, AllowedMediaType> = {
  "image/jpeg": {
    kind: "image",
    ext: ".jpg",
    sniff: (b) => b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  },
  "image/png": {
    kind: "image",
    ext: ".png",
    sniff: (b) =>
      b.length >= 4 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
  },
  "image/webp": {
    kind: "image",
    ext: ".webp",
    sniff: (b) =>
      b.length >= 12 &&
      b.toString("ascii", 0, 4) === "RIFF" &&
      b.toString("ascii", 8, 12) === "WEBP",
  },
  "image/gif": {
    kind: "image",
    ext: ".gif",
    sniff: (b) =>
      b.length >= 6 && (b.toString("ascii", 0, 6) === "GIF87a" || b.toString("ascii", 0, 6) === "GIF89a"),
  },
  "image/avif": {
    kind: "image",
    ext: ".avif",
    sniff: (b) =>
      b.length >= 12 &&
      b.toString("ascii", 4, 8) === "ftyp" &&
      ["avif", "avis"].includes(b.toString("ascii", 8, 12)),
  },
}

const MP4_BRAND_RE =
  /^(isom|iso[2-9]|mp4[12]|mp71|mmp4|avc1|hvc1|hev1|m4v |m4a |f4v |3g[2-9p][0-9a-z ]?|dash|msdh|msix|msnv|nvr1|xavc|sony|ndxc|ndxh)$/i
const NON_VIDEO_FTYP_BRANDS = new Set(["avif", "avis", "heic", "heix", "hevc", "hevx", "mif1", "msf1", "qt  "])
const QUICKTIME_ATOMS = new Set(["moov", "mdat", "wide", "free", "skip", "pnot"])

function isMp4Video(b: Buffer): boolean {
  if (b.length < 12 || b.toString("ascii", 4, 8) !== "ftyp") return false
  const majorBrand = b.toString("ascii", 8, 12)
  if (NON_VIDEO_FTYP_BRANDS.has(majorBrand.toLowerCase())) return false
  if (MP4_BRAND_RE.test(majorBrand)) return true

  // Inspect compatible brands inside the ftyp box (bytes 16..boxSize) for console/camera MP4s (PS4/PS5, Sony, etc.)
  const boxSize = b.readUInt32BE(0)
  const limit = Math.min(b.length, boxSize >= 16 && boxSize <= 512 ? boxSize : 64)
  for (let offset = 16; offset + 4 <= limit; offset += 4) {
    const compat = b.toString("ascii", offset, offset + 4)
    if (MP4_BRAND_RE.test(compat)) return true
  }
  return false
}

const ALLOWED_VIDEO_TYPES: AllowedMediaType[] = [
  {
    kind: "video",
    ext: ".mp4",
    sniff: isMp4Video,
  },
  {
    kind: "video",
    ext: ".mov",
    sniff: (b) =>
      b.length >= 12 &&
      ((b.toString("ascii", 4, 8) === "ftyp" && b.toString("ascii", 8, 12) === "qt  ") ||
        (b.readUInt32BE(0) >= 8 && QUICKTIME_ATOMS.has(b.toString("ascii", 4, 8)))),
  },
  {
    kind: "video",
    ext: ".webm",
    sniff: (b) =>
      b.length >= 8 &&
      b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3 &&
      b.toString("ascii", 0, Math.min(b.length, 128)).includes("webm"),
  },
]

function detectMediaType(buffer: Buffer): AllowedMediaType | null {
  for (const type of [...Object.values(ALLOWED_IMAGE_TYPES), ...ALLOWED_VIDEO_TYPES]) {
    if (type.sniff(buffer)) return type
  }
  return null
}

function sizeError(maxBytes: number): Error {
  return new Error(`Media exceeds the ${maxBytes / (1024 * 1024)} MB limit`)
}

async function saveUpload(file: File, allowVideo: boolean): Promise<string> {
  const initialLimit = allowVideo ? MAX_VIDEO_FILE_SIZE_BYTES : MAX_IMAGE_FILE_SIZE_BYTES
  if (file.size === 0 || file.size > initialLimit) throw sizeError(initialLimit)

  const buffer = Buffer.from(await file.arrayBuffer())
  if (buffer.length === 0 || buffer.length > initialLimit) throw sizeError(initialLimit)

  const detected = detectMediaType(buffer)
  if (!detected || (!allowVideo && detected.kind === "video")) {
    const headerHex = buffer.subarray(0, 24).toString("hex")
    const headerAscii = buffer
      .subarray(0, 24)
      .toString("ascii")
      .replace(/[^\x20-\x7e]/g, ".")
    console.warn(`[storage] Rejected upload "${file.name}" (${buffer.length}B) header=${headerHex} (${headerAscii})`)
    throw new Error(allowVideo ? "Unsupported or invalid media file" : "Unsupported or invalid image file")
  }
  const typeLimit = detected.kind === "video" ? MAX_VIDEO_FILE_SIZE_BYTES : MAX_IMAGE_FILE_SIZE_BYTES
  if (buffer.length > typeLimit) throw sizeError(typeLimit)

  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true })
  }

  const fileName = `${Date.now()}-${crypto.randomUUID()}${detected.ext}`
  await fs.promises.writeFile(path.join(UPLOADS_DIR, fileName), buffer)
  return `/uploads/${fileName}`
}

/**
 * Saves a verified raster image up to 5 MB with a server-derived extension.
 */
export async function uploadImage(file: File): Promise<string> {
  return saveUpload(file, false)
}

/**
 * Saves an import image or an MP4/MOV/WebM video, verified by magic bytes.
 */
export async function uploadImportMedia(file: File): Promise<string> {
  return saveUpload(file, true)
}

/**
 * Deletes a locally stored upload under `/uploads/` if it exists on disk.
 */
export async function deleteLocalUpload(url: string | null | undefined): Promise<void> {
  if (!url || !url.startsWith("/uploads/")) return

  const fileName = path.basename(url)
  if (!fileName || fileName === "." || fileName === "..") return

  const uploadsRoot = path.resolve(UPLOADS_DIR)
  const filePath = path.resolve(uploadsRoot, fileName)
  if (!filePath.startsWith(uploadsRoot + path.sep)) return

  if (fs.existsSync(filePath)) {
    try {
      await fs.promises.unlink(filePath)
    } catch (err) {
      console.warn("Could not delete file from disk:", err)
    }
  }
}
