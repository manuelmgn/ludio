import { afterEach, describe, expect, it } from "vitest"
import fs from "fs"
import path from "path"
import { deleteLocalUpload, uploadImage, uploadImportMedia } from "./storage"

const UPLOADS_DIR = path.join(process.cwd(), "public", "uploads")
const createdUrls: string[] = []

function makeFile(bytes: number[], name = "test.png", type = "image/png"): File {
  return new File([new Uint8Array(bytes)], name, { type })
}

const PNG_BYTES = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]
const JPEG_BYTES = [0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70]

afterEach(async () => {
  for (const url of createdUrls.splice(0)) {
    await deleteLocalUpload(url)
  }
})

describe("uploadImage", () => {
  it("stores a valid PNG with a server-derived extension", async () => {
    const url = await uploadImage(makeFile(PNG_BYTES, "../../evil.php.png"))
    createdUrls.push(url)

    expect(url).toMatch(
      /^\/uploads\/\d+-[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.png$/
    )
    expect(fs.existsSync(path.join(UPLOADS_DIR, path.basename(url)))).toBe(true)
  })

  it("stores a valid JPEG regardless of the client filename", async () => {
    const url = await uploadImage(makeFile(JPEG_BYTES, "photo.html", "image/jpeg"))
    createdUrls.push(url)

    expect(url.endsWith(".jpg")).toBe(true)
  })

  it("rejects non-image content even with an image extension", async () => {
    const html = Array.from(Buffer.from("<html><body>xss</body></html>"))
    await expect(uploadImage(makeFile(html, "evil.png"))).rejects.toThrow(
      /invalid image/i
    )
  })

  it("rejects files above the 5 MB limit", async () => {
    const big = new File([new Uint8Array(6 * 1024 * 1024)], "big.png", {
      type: "image/png",
    })
    await expect(uploadImage(big)).rejects.toThrow(/5 MB/)
  })

  it("rejects empty files", async () => {
    const empty = makeFile([], "empty.png")
    await expect(uploadImage(empty)).rejects.toThrow(/5 MB/)
  })
})

describe("uploadImportMedia", () => {
  const MP4_BYTES = [
    0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70,
    0x69, 0x73, 0x6f, 0x6d, 0x00, 0x00, 0x00, 0x00,
  ]
  const MOV_BYTES = [
    0x00, 0x00, 0x00, 0x14, 0x66, 0x74, 0x79, 0x70,
    0x71, 0x74, 0x20, 0x20, 0x00, 0x00, 0x00, 0x00,
  ]
  const WEBM_BYTES = [
    0x1a, 0x45, 0xdf, 0xa3, 0x42, 0x82, 0x84, 0x77,
    0x65, 0x62, 0x6d, 0x00, 0x00, 0x00, 0x00, 0x00,
  ]

  it("stores valid MP4, MOV and WebM files with server-derived extensions", async () => {
    const cases = [
      { bytes: MP4_BYTES, name: "clip.mp4", type: "video/mp4", extension: ".mp4" },
      { bytes: MOV_BYTES, name: "clip.mov", type: "video/quicktime", extension: ".mov" },
      { bytes: WEBM_BYTES, name: "clip.webm", type: "video/webm", extension: ".webm" },
    ]

    for (const item of cases) {
      const url = await uploadImportMedia(makeFile(item.bytes, item.name, item.type))
      createdUrls.push(url)
      expect(url.endsWith(item.extension)).toBe(true)
    }

    const hevcMp4 = [0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x68, 0x76, 0x63, 0x31]
    const moovMov = [0x00, 0x00, 0x00, 0x10, 0x6d, 0x6f, 0x6f, 0x76, 0x00, 0x00, 0x00, 0x08]
    // Console/camera MP4 with custom major brand ("PS4 ") and standard compatible brand ("mp42")
    const compatBrandMp4 = Buffer.from([
      0x00, 0x00, 0x00, 0x18, // box size 24
      0x66, 0x74, 0x79, 0x70, // "ftyp"
      0x50, 0x53, 0x34, 0x20, // major brand "PS4 "
      0x00, 0x00, 0x00, 0x00, // minor version
      0x6d, 0x70, 0x34, 0x32, // compatible brand "mp42"
      0x69, 0x73, 0x6f, 0x6d, // compatible brand "isom"
    ])
    const hevcUrl = await uploadImportMedia(makeFile(hevcMp4, "ps5.mp4", "video/mp4"))
    const movUrl = await uploadImportMedia(makeFile(moovMov, "legacy.mov", "video/quicktime"))
    const compatUrl = await uploadImportMedia(makeFile(Array.from(compatBrandMp4), "ps4.mp4", "video/mp4"))
    createdUrls.push(hevcUrl, movUrl, compatUrl)
    expect(hevcUrl.endsWith(".mp4")).toBe(true)
    expect(movUrl.endsWith(".mov")).toBe(true)
    expect(compatUrl.endsWith(".mp4")).toBe(true)
  })

  it("continues to accept valid images", async () => {
    const url = await uploadImportMedia(makeFile(PNG_BYTES))
    createdUrls.push(url)
    expect(url.endsWith(".png")).toBe(true)
  })

  it("rejects fake videos and keeps uploadImage image-only", async () => {
    await expect(uploadImportMedia(makeFile([1, 2, 3], "fake.mp4", "video/mp4"))).rejects.toThrow(
      /invalid media/i
    )
    await expect(uploadImage(makeFile(MP4_BYTES, "clip.mp4", "video/mp4"))).rejects.toThrow(
      /invalid image/i
    )
  })

  it("rejects videos above the 100 MB limit", async () => {
    const big = makeFile(MP4_BYTES, "big.mp4", "video/mp4")
    Object.defineProperty(big, "size", { value: 101 * 1024 * 1024 })
    await expect(uploadImportMedia(big)).rejects.toThrow(/100 MB/)
  })
})

describe("deleteLocalUpload", () => {
  it("removes an existing upload and ignores anything else", async () => {
    const url = await uploadImage(makeFile(PNG_BYTES))
    const filePath = path.join(UPLOADS_DIR, path.basename(url))

    await deleteLocalUpload(url)
    expect(fs.existsSync(filePath)).toBe(false)

    // Non-upload URLs and traversal attempts are no-ops
    await expect(deleteLocalUpload("/etc/passwd")).resolves.toBeUndefined()
    await expect(deleteLocalUpload("/uploads/..")).resolves.toBeUndefined()
    await expect(deleteLocalUpload(null)).resolves.toBeUndefined()
  })
})
