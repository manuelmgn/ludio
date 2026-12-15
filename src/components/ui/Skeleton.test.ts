import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { Skeleton } from "./Skeleton"

describe("Skeleton", () => {
  it("renders a decorative shimmer with its layout classes", () => {
    const html = renderToStaticMarkup(
      createElement(Skeleton, { className: "h-8 w-32 rounded-xl" })
    )

    expect(html).toContain('aria-hidden="true"')
    expect(html).toContain("skeleton-shimmer")
    expect(html).toContain("h-8 w-32 rounded-xl")
  })
})
