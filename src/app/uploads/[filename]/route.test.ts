import fs from "fs"
import path from "path"
import { afterEach, describe, expect, it } from "vitest"
import { GET, HEAD } from "./route"

const UPLOADS_DIR = path.join(process.cwd(), "public", "uploads")
const createdFiles: string[] = []

function createTempUpload(filename: string, content: Buffer): string {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true })
  const filePath = path.join(UPLOADS_DIR, filename)
  fs.writeFileSync(filePath, content)
  createdFiles.push(filePath)
  return filename
}

afterEach(() => {
  for (const filePath of createdFiles.splice(0)) {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath)
  }
})

describe("/uploads/[filename] route", () => {
  it("serves runtime-uploaded files with full and partial Range responses", async () => {
    const payload = Buffer.from("0123456789abcdef")
    const filename = createTempUpload(`test-${Date.now()}.mp4`, payload)

    const headRes = await HEAD(new Request(`http://localhost/uploads/${filename}`), {
      params: Promise.resolve({ filename }),
    })
    expect(headRes.status).toBe(200)
    expect(headRes.headers.get("content-type")).toBe("video/mp4")
    expect(headRes.headers.get("content-length")).toBe(String(payload.length))
    expect(headRes.headers.get("accept-ranges")).toBe("bytes")

    const fullRes = await GET(new Request(`http://localhost/uploads/${filename}`), {
      params: Promise.resolve({ filename }),
    })
    expect(fullRes.status).toBe(200)
    expect(Buffer.from(await fullRes.arrayBuffer()).toString()).toBe("0123456789abcdef")

    const rangeRes = await GET(
      new Request(`http://localhost/uploads/${filename}`, { headers: { range: "bytes=4-7" } }),
      { params: Promise.resolve({ filename }) }
    )
    expect(rangeRes.status).toBe(206)
    expect(rangeRes.headers.get("content-range")).toBe("bytes 4-7/16")
    expect(Buffer.from(await rangeRes.arrayBuffer()).toString()).toBe("4567")

    const suffixRes = await GET(
      new Request(`http://localhost/uploads/${filename}`, { headers: { range: "bytes=-4" } }),
      { params: Promise.resolve({ filename }) }
    )
    expect(suffixRes.status).toBe(206)
    expect(suffixRes.headers.get("content-range")).toBe("bytes 12-15/16")
    expect(Buffer.from(await suffixRes.arrayBuffer()).toString()).toBe("cdef")
  })

  it("rejects path traversal and unknown extensions", async () => {
    const res1 = await GET(new Request("http://localhost/uploads/.."), {
      params: Promise.resolve({ filename: "../package.json" }),
    })
    expect(res1.status).toBe(404)

    const res2 = await GET(new Request("http://localhost/uploads/test.txt"), {
      params: Promise.resolve({ filename: "test.txt" }),
    })
    expect(res2.status).toBe(404)
  })
})
