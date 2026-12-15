import fs from "fs"
import path from "path"
import { Readable } from "stream"

export const runtime = "nodejs"

const UPLOADS_DIR = path.join(process.cwd(), "public", "uploads")
const SAFE_FILENAME_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/

const MIME_BY_EXT: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".avif": "image/avif",
  ".mp4": "video/mp4",
  ".mov": "video/quicktime",
  ".webm": "video/webm",
}

function resolveUploadFile(filename: string): { filePath: string; contentType: string } | null {
  if (!SAFE_FILENAME_RE.test(filename) || filename.includes("..")) return null
  const ext = path.extname(filename).toLowerCase()
  const contentType = MIME_BY_EXT[ext]
  if (!contentType) return null

  const uploadsRoot = path.resolve(UPLOADS_DIR)
  const filePath = path.resolve(uploadsRoot, filename)
  if (!filePath.startsWith(uploadsRoot + path.sep)) return null

  return { filePath, contentType }
}

function baseHeaders(contentType: string, contentLength: number): Headers {
  return new Headers({
    "Content-Type": contentType,
    "Content-Length": String(contentLength),
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=31536000, immutable",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; sandbox",
  })
}

async function statUpload(filename: string) {
  const resolved = resolveUploadFile(filename)
  if (!resolved) return null

  try {
    const stat = await fs.promises.stat(/* turbopackIgnore: true */ resolved.filePath)
    if (!stat.isFile()) return null
    return { ...resolved, size: stat.size }
  } catch {
    return null
  }
}

export async function HEAD(
  _request: Request,
  context: { params: Promise<{ filename: string }> }
) {
  const { filename } = await context.params
  const info = await statUpload(filename)
  if (!info) return new Response("Not Found", { status: 404 })

  return new Response(null, {
    status: 200,
    headers: baseHeaders(info.contentType, info.size),
  })
}

export async function GET(
  request: Request,
  context: { params: Promise<{ filename: string }> }
) {
  const { filename } = await context.params
  const info = await statUpload(filename)
  if (!info) return new Response("Not Found", { status: 404 })

  const rangeHeader = request.headers.get("range")
  if (rangeHeader) {
    const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim())
    if (!match || (!match[1] && !match[2])) {
      return new Response("Range Not Satisfiable", {
        status: 416,
        headers: { "Content-Range": `bytes */${info.size}` },
      })
    }

    let start: number
    let end: number
    if (!match[1] && match[2]) {
      const suffixLength = Number.parseInt(match[2], 10)
      if (!Number.isFinite(suffixLength) || suffixLength <= 0) {
        return new Response("Range Not Satisfiable", {
          status: 416,
          headers: { "Content-Range": `bytes */${info.size}` },
        })
      }
      start = Math.max(0, info.size - suffixLength)
      end = info.size - 1
    } else {
      start = Number.parseInt(match[1], 10)
      end = match[2] ? Math.min(Number.parseInt(match[2], 10), info.size - 1) : info.size - 1
    }

    if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= info.size) {
      return new Response("Range Not Satisfiable", {
        status: 416,
        headers: { "Content-Range": `bytes */${info.size}` },
      })
    }

    const chunkSize = end - start + 1
    const headers = baseHeaders(info.contentType, chunkSize)
    headers.set("Content-Range", `bytes ${start}-${end}/${info.size}`)
    const stream = fs.createReadStream(/* turbopackIgnore: true */ info.filePath, { start, end })
    return new Response(Readable.toWeb(stream) as ReadableStream, {
      status: 206,
      headers,
    })
  }

  const stream = fs.createReadStream(/* turbopackIgnore: true */ info.filePath)
  return new Response(Readable.toWeb(stream) as ReadableStream, {
    status: 200,
    headers: baseHeaders(info.contentType, info.size),
  })
}
