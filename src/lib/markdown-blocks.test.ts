import { describe, expect, it } from "vitest"
import { parseMarkdownBlocks } from "./markdown-blocks"

describe("parseMarkdownBlocks", () => {
  it("parses headings H1 through H4 and clamps H5/H6 to H4", () => {
    const md = [
      "# Título 1",
      "## Título 2",
      "### Título 3",
      "#### Título 4",
      "##### Título 5",
      "###### Título 6",
    ].join("\n")

    expect(parseMarkdownBlocks(md)).toEqual([
      { type: "h1", text: "Título 1" },
      { type: "h2", text: "Título 2" },
      { type: "h3", text: "Título 3" },
      { type: "h4", text: "Título 4" },
      { type: "h4", text: "Título 5" },
      { type: "h4", text: "Título 6" },
    ])
  })

  it("parses paragraphs, lists, and quotes alongside headings", () => {
    const md = [
      "#### Notas finais",
      "Primeiro parágrafo",
      "segunda liña",
      "",
      "- punto 1",
      "* punto 2",
      "",
      "> cita importante",
    ].join("\n")

    expect(parseMarkdownBlocks(md)).toEqual([
      { type: "h4", text: "Notas finais" },
      { type: "p", lines: ["Primeiro parágrafo", "segunda liña"] },
      { type: "ul", items: ["punto 1", "punto 2"] },
      { type: "quote", lines: ["cita importante"] },
    ])
  })
})
