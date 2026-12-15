import { createElement, Fragment, type ReactNode } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { PageLoadingShell } from "./PageLoadingShell"

vi.mock("react", async (importOriginal) => {
  const react = await importOriginal<typeof import("react")>()
  return {
    ...react,
    ViewTransition: ({ children }: { children: ReactNode }) => createElement(Fragment, null, children),
  }
})

describe("PageLoadingShell", () => {
  it("exposes the import loading label while hiding decorative geometry", () => {
    const html = renderToStaticMarkup(
      createElement(PageLoadingShell, {
        variant: "import",
        label: "Cargando importación...",
      })
    )

    expect(html).toContain('role="status"')
    expect(html).toContain('aria-busy="true"')
    expect(html).toContain("Cargando importación...")
    expect(html).toContain('aria-hidden="true"')
    expect(html).toContain("max-w-5xl")
  })
})
