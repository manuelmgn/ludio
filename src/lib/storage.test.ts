import { afterEach, describe, expect, it } from "vitest"
import fs from "fs"
import path from "path"
import { deleteLocalUpload, uploadImage } from "./storage"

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
