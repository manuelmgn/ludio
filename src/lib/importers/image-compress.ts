const COMPRESS_THRESHOLD_BYTES = 1.5 * 1024 * 1024
const MAX_UPLOAD_BYTES = 4.9 * 1024 * 1024
const MAX_GIF_BYTES = 5 * 1024 * 1024
const MAX_DIMENSION = 2560
const FALLBACK_MAX_DIMENSION = 1920
const WEBP_QUALITY = 0.85
const FALLBACK_QUALITY = 0.72
const JPEG_QUALITY = 0.85

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality))
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error("Non se puido ler a imaxe."))
    }
    img.src = url
  })
}

function replaceExtension(name: string, ext: string): string {
  const base = name.replace(/\.[^.]+$/, "") || "imaxe"
  return `${base}${ext}`
}

async function encodeScaled(
  img: HTMLImageElement,
  maxDimension: number,
  quality: number
): Promise<{ blob: Blob; extension: ".webp" | ".jpg" } | null> {
  const longestSide = Math.max(img.naturalWidth, img.naturalHeight)
  if (!longestSide) return null

  const scale = Math.min(1, maxDimension / longestSide)
  const width = Math.max(1, Math.round(img.naturalWidth * scale))
  const height = Math.max(1, Math.round(img.naturalHeight * scale))

  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext("2d")
  if (!ctx) return null

  // Encode WebP without white background fill so PNG alpha transparency is preserved
  ctx.drawImage(img, 0, 0, width, height)
  const webpBlob = await canvasToBlob(canvas, "image/webp", quality)
  if (webpBlob && webpBlob.type === "image/webp") {
    return { blob: webpBlob, extension: ".webp" }
  }

  // Fallback to JPEG: paint white background first so transparent areas don't turn black
  ctx.save()
  ctx.globalCompositeOperation = "destination-over"
  ctx.fillStyle = "#ffffff"
  ctx.fillRect(0, 0, width, height)
  ctx.restore()

  const jpegBlob = await canvasToBlob(canvas, "image/jpeg", Math.min(quality, JPEG_QUALITY))
  if (jpegBlob) {
    return { blob: jpegBlob, extension: ".jpg" }
  }

  return null
}

/**
 * Prepares a local image for upload:
 * - GIFs up to 5 MB are returned untouched (animations preserved).
 * - Images over 1.5 MB are resized to max 2560px on the long edge and encoded
 *   as WebP 0.85 (preserving alpha; falling back to JPEG when WebP encoding is unavailable).
 * - If the encoded output still exceeds 4.9 MB, retries at 1920px / quality 0.72 so it stays
 *   safely below the 5 MB server upload limit.
 */
export async function prepareImageForUpload(file: File): Promise<File> {
  const isGif = file.type === "image/gif" || /\.gif$/i.test(file.name)
  if (isGif && file.size <= MAX_GIF_BYTES) return file
  if (file.size <= COMPRESS_THRESHOLD_BYTES) return file

  const img = await loadImageElement(file)
  let encoded = await encodeScaled(img, MAX_DIMENSION, WEBP_QUALITY)
  if (encoded && encoded.blob.size > MAX_UPLOAD_BYTES) {
    const smaller = await encodeScaled(img, FALLBACK_MAX_DIMENSION, FALLBACK_QUALITY)
    if (smaller) encoded = smaller
  }
  if (!encoded) return file

  return new File([encoded.blob], replaceExtension(file.name, encoded.extension), {
    type: encoded.blob.type || (encoded.extension === ".webp" ? "image/webp" : "image/jpeg"),
    lastModified: Date.now(),
  })
}
