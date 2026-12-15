const COMPRESS_THRESHOLD_BYTES = 1.5 * 1024 * 1024
const MAX_GIF_BYTES = 5 * 1024 * 1024
const MAX_DIMENSION = 2560
const WEBP_QUALITY = 0.85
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

/**
 * Prepares a local image for upload:
 * - GIFs up to 5 MB are returned untouched (animations preserved).
 * - Images over 1.5 MB are resized to max 2560px on the long edge and encoded
 *   as WebP 0.85 (falling back to JPEG when WebP encoding is unavailable).
 */
export async function prepareImageForUpload(file: File): Promise<File> {
  const isGif = file.type === "image/gif" || /\.gif$/i.test(file.name)
  if (isGif && file.size <= MAX_GIF_BYTES) return file
  if (file.size <= COMPRESS_THRESHOLD_BYTES) return file

  const img = await loadImageElement(file)
  const longestSide = Math.max(img.naturalWidth, img.naturalHeight)
  if (!longestSide) return file

  const scale = Math.min(1, MAX_DIMENSION / longestSide)
  const width = Math.max(1, Math.round(img.naturalWidth * scale))
  const height = Math.max(1, Math.round(img.naturalHeight * scale))

  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext("2d")
  if (!ctx) return file

  ctx.fillStyle = "#ffffff"
  ctx.fillRect(0, 0, width, height)
  ctx.drawImage(img, 0, 0, width, height)

  let blob = await canvasToBlob(canvas, "image/webp", WEBP_QUALITY)
  let extension = ".webp"
  if (!blob || blob.type !== "image/webp") {
    blob = await canvasToBlob(canvas, "image/jpeg", JPEG_QUALITY)
    extension = ".jpg"
  }
  if (!blob) return file

  return new File([blob], replaceExtension(file.name, extension), {
    type: blob.type || (extension === ".webp" ? "image/webp" : "image/jpeg"),
    lastModified: Date.now(),
  })
}
