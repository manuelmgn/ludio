import crypto from "crypto"
import fs from "fs"
import path from "path"

const UPLOADS_DIR = path.join(process.cwd(), "public", "uploads")
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024

interface AllowedImageType {
  ext: string
  sniff: (buffer: Buffer) => boolean
}

const ALLOWED_IMAGE_TYPES: Record<string, AllowedImageType> = {
  "image/jpeg": {
    ext: ".jpg",
    sniff: (b) => b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  },
  "image/png": {
    ext: ".png",
    sniff: (b) =>
      b.length >= 4 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
  },
  "image/webp": {
    ext: ".webp",
    sniff: (b) =>
      b.length >= 12 &&
      b.toString("ascii", 0, 4) === "RIFF" &&
      b.toString("ascii", 8, 12) === "WEBP",
  },
  "image/gif": {
    ext: ".gif",
    sniff: (b) =>
      b.length >= 6 && (b.toString("ascii", 0, 6) === "GIF87a" || b.toString("ascii", 0, 6) === "GIF89a"),
  },
  "image/avif": {
    ext: ".avif",
    sniff: (b) =>
      b.length >= 12 &&
      b.toString("ascii", 4, 8) === "ftyp" &&
      ["avif", "avis"].includes(b.toString("ascii", 8, 12)),
  },
}

function detectImageType(buffer: Buffer): AllowedImageType | null {
  for (const type of Object.values(ALLOWED_IMAGE_TYPES)) {
    if (type.sniff(buffer)) return type
  }
  return null
}

/**
 * Saves an uploaded image file to `public/uploads` with a collision-free name
 * and returns its public URL path.
 *
 * Only real raster images (JPEG/PNG/WebP/GIF/AVIF, verified by magic bytes) up
 * to 5 MB are accepted; the extension is derived from the detected type, never
 * from the client-supplied filename.
 */
export async function uploadImage(file: File): Promise<string> {
  if (file.size === 0 || file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error(`Image exceeds the ${MAX_FILE_SIZE_BYTES / (1024 * 1024)} MB limit`)
  }

  const bytes = await file.arrayBuffer()
  const buffer = Buffer.from(bytes)

  if (buffer.length === 0 || buffer.length > MAX_FILE_SIZE_BYTES) {
    throw new Error(`Image exceeds the ${MAX_FILE_SIZE_BYTES / (1024 * 1024)} MB limit`)
  }

  const detected = detectImageType(buffer)
  if (!detected) {
    throw new Error("Unsupported or invalid image file")
  }

  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true })
  }

  const uniqueSuffix = crypto.randomUUID()
  const fileName = `${Date.now()}-${uniqueSuffix}${detected.ext}`
  const filePath = path.join(UPLOADS_DIR, fileName)

  await fs.promises.writeFile(filePath, buffer)

  return `/uploads/${fileName}`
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
