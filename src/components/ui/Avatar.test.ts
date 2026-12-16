import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { Avatar } from "./Avatar"

function renderAvatar(src?: string | null) {
  return renderToStaticMarkup(createElement(Avatar, { name: "Dex", src }))
}

describe("Avatar", () => {
  it.each([
    "/uploads/avatar.png",
    "/uploads/avatar.PNG?v=2",
    "/uploads/avatar.webp",
    "/uploads/avatar.gif",
    "/uploads/avatar.avif",
  ])("renders alpha-capable image %s without background or circular clipping", (src) => {
    const html = renderAvatar(src)
    expect(html).not.toContain("bg-primary-tint")
    expect(html).not.toContain("rounded-full")
    expect(html).toContain("object-contain")
  })

  it("keeps circular cover framing without initials background for JPEG images", () => {
    const html = renderAvatar("/uploads/avatar.jpg")
    expect(html).not.toContain("bg-primary-tint")
    expect(html).toContain("rounded-full")
    expect(html).toContain("object-cover")
  })

  it("keeps circular framing and tint background for the initials fallback", () => {
    const html = renderAvatar(null)
    expect(html).toContain("bg-primary-tint")
    expect(html).toContain("rounded-full")
  })
})
