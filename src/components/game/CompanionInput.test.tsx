import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { LanguageProvider } from "@/contexts/LanguageContext"
import { CompanionInput, filterCompanionSuggestions } from "./CompanionInput"

describe("filterCompanionSuggestions", () => {
  it("matches partial names and excludes selected companions case-insensitively", () => {
    expect(filterCompanionSuggestions(["Ana", "Bruno", "Carla"], ["ana"], "a")).toEqual([
      "Carla",
    ])
  })

  it("returns at most eight suggestions", () => {
    const names = Array.from({ length: 10 }, (_, index) => `Person ${index}`)
    expect(filterCompanionSuggestions(names, [], "")).toHaveLength(8)
  })
})

describe("CompanionInput", () => {
  it("renders the company label and selected names as removable tags", () => {
    const html = renderToStaticMarkup(
      <LanguageProvider initialLanguage="gl">
        <CompanionInput value={["Ana", "Bruno"]} suggestions={[]} onChange={vi.fn()} />
      </LanguageProvider>
    )
    expect(html).toContain("Compañía")
    expect(html).toContain("Ana")
    expect(html).toContain("Bruno")
    expect(html).toContain("Eliminar a Ana")
  })
})
