import fs from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"
import manifest from "./manifest"
import glDict from "@/dictionaries/gl.json"
import ptDict from "@/dictionaries/pt.json"

describe("PWA manifest", () => {
  const m = manifest()

  it("defines required standalone metadata and launch handler", () => {
    expect(m.id).toBe("/")
    expect(m.start_url).toBe("/")
    expect(m.scope).toBe("/")
    expect(m.display).toBe("standalone")
    expect(m.launch_handler?.client_mode).toBe("focus-existing")
    expect(m.share_target?.action).toBe("/search")
    expect(m.file_handlers?.[0]?.action).toBe("/settings")
  })

  it("references existing PNG icon files in public/", () => {
    expect(m.icons && m.icons.length).toBeGreaterThanOrEqual(4)
    for (const icon of m.icons ?? []) {
      const diskPath = path.join(process.cwd(), "public", icon.src)
      expect(fs.existsSync(diskPath), `Missing icon file: ${icon.src}`).toBe(true)
    }
  })

  it("uses active routes for shortcuts (no /dashboard redirect)", () => {
    const urls = (m.shortcuts ?? []).map((s) => s.url)
    expect(urls).toContain("/search")
    expect(urls).toContain("/library")
    expect(urls).toContain("/stats")
    expect(urls).not.toContain("/dashboard")
  })
})

describe("PWA i18n keys", () => {
  it("keeps pwa_* keys synchronized between gl and pt dictionaries", () => {
    const glKeys = Object.keys(glDict).filter((k) => k.startsWith("pwa_")).sort()
    const ptKeys = Object.keys(ptDict).filter((k) => k.startsWith("pwa_")).sort()
    expect(glKeys).toEqual(ptKeys)
    expect(glKeys).not.toContain("pwa_install_unavailable")
  })
})
