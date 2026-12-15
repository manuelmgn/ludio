import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { Avatar } from "./Avatar"

function renderAvatar(src?: string | null) {
  return renderToStaticMarkup(createElement(Avatar, { name: "Dex", src }))
}

describe("Avatar", () => {
  it.each(["/uploads/avatar.png", "/uploads/avatar.PNG?v=2"])(
    "omits the container background for PNG image %s",
    (src) => {
      expect(renderAvatar(src)).not.toContain("bg-primary-tint")
    }
  )

  it("keeps the container background for non-PNG images", () => {
    expect(renderAvatar("/uploads/avatar.jpg")).toContain("bg-primary-tint")
  })

  it("keeps the container background for the initials fallback", () => {
    expect(renderAvatar(null)).toContain("bg-primary-tint")
  })
})
