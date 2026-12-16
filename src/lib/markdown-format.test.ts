import { describe, expect, it } from "vitest"
import { applyMarkdownAction, insertAtCursor } from "./markdown-format"

describe("applyMarkdownAction", () => {
  it("wraps and unwraps bold", () => {
    const on = applyMarkdownAction("bold", "hola mundo", 0, 4)
    expect(on.value).toBe("**hola** mundo")
    const off = applyMarkdownAction("bold", on.value, 0, 8)
    expect(off.value).toBe("hola mundo")
  })

  it("prefixes and unprefixes selected lines", () => {
    const on = applyMarkdownAction("list", "a\nb", 0, 3)
    expect(on.value).toBe("- a\n- b")
    expect(applyMarkdownAction("list", on.value, 0, on.value.length).value).toBe("a\nb")
  })

  it("adds, switches, and toggles headings from H1 through H4", () => {
    expect(applyMarkdownAction("heading", "x\ntitulo", 4, 4).value).toBe("x\n## titulo")
    const h1 = applyMarkdownAction("h1", "titulo", 0, 6)
    expect(h1.value).toBe("# titulo")
    const h4 = applyMarkdownAction("h4", h1.value, 0, h1.value.length)
    expect(h4.value).toBe("#### titulo")
    const h3 = applyMarkdownAction("h3", h4.value, 0, h4.value.length)
    expect(h3.value).toBe("### titulo")
    const off = applyMarkdownAction("h3", h3.value, 0, h3.value.length)
    expect(off.value).toBe("titulo")
  })
})

describe("insertAtCursor", () => {
  it("separates the snippet into its own paragraph", () => {
    expect(insertAtCursor("ab", 1, 1, "![](/x.png)").value).toBe("a\n\n![](/x.png)\n\nb")
  })
})
