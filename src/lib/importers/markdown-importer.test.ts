import { describe, expect, it } from "vitest"
import { parseMarkdownGameFile } from "./markdown-importer"

describe("parseMarkdownGameFile", () => {
  it("extracts YAML frontmatter and markdown notes", () => {
    const md = `---
title: Hollow Knight
status: Completado
platform: Nintendo Switch
rating: 5
price: 14,99 €
store: Nintendo eShop
favorite: true
---

Obra mestra absoluta.`

    const parsed = parseMarkdownGameFile("hk.md", md)
    expect(parsed.title).toBe("Hollow Knight")
    expect(parsed.status).toBe("COMPLETED")
    expect(parsed.platform).toBe("Nintendo Switch")
    expect(parsed.rating).toBe(5)
    expect(parsed.purchasePrice).toBe(14.99)
    expect(parsed.storeName).toBe("Nintendo eShop")
    expect(parsed.isFavorite).toBe(true)
    expect(parsed.notes).toBe("Obra mestra absoluta.")
  })

  it("falls back to heading or filename when frontmatter is absent", () => {
    const parsed = parseMarkdownGameFile("celeste_notes.md", "# Celeste\n\nGran xogo.")
    expect(parsed.title).toBe("Celeste")
    expect(parsed.status).toBe("NOT_STARTED")
  })
})
