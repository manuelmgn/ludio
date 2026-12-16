import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { LanguageProvider } from "@/contexts/LanguageContext"
import { Toast, type ToastStatus } from "./Toast"

describe("Toast", () => {
  const statuses: ToastStatus[] = ["loading", "success", "error", "warning", "info"]

  it.each(statuses)("renders %s state with expected message and role", (status) => {
    const html = renderToStaticMarkup(
      <LanguageProvider initialLanguage="gl">
        <Toast status={status} message={`Msg ${status}`} onDismiss={vi.fn()} />
      </LanguageProvider>
    )
    expect(html).toContain(`Msg ${status}`)
    expect(html).toContain(status === "error" ? 'role="alert"' : 'role="status"')
    expect(html).toContain('aria-label="Pechar"')
    if (status === "loading") {
      expect(html).toContain("animate-spin")
    }
  })
})
