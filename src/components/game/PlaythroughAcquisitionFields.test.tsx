import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { LanguageProvider } from "@/contexts/LanguageContext"
import {
  PlaythroughAcquisitionFields,
  resolvePhysicalForPurchaseStore,
} from "./PlaythroughAcquisitionFields"

const baseProps = {
  mode: "price" as const,
  onModeChange: vi.fn(),
  stores: [{ id: "s1", name: "Steam" }],
  plans: [{ id: "p1", name: "Game Pass" }],
  layout: "stacked" as const,
  inputClassName: "input-test",
}

describe("PlaythroughAcquisitionFields", () => {
  it("shows yellow Compra and green Venda buttons when neither has info", () => {
    const html = renderToStaticMarkup(
      <LanguageProvider initialLanguage="gl">
        <PlaythroughAcquisitionFields {...baseProps} defaults={{}} />
      </LanguageProvider>
    )

    expect(html).toContain("border-amber-300/60 text-amber-300")
    expect(html).toContain("border-emerald-300/60 text-emerald-300")
    expect(html).toContain("border-sky-300/60 text-sky-300")
    expect(html).toContain("Compra")
    expect(html).toContain("Venda")
    expect(html).toContain("Gastos")
    expect(html).not.toContain('name="purchasePrice"')
    expect(html).not.toContain('name="salePrice"')
    expect(html).not.toContain('name="extraExpenses"')
  })

  it("renders expense inputs and add button when extraExpenses are present", () => {
    const html = renderToStaticMarkup(
      <LanguageProvider initialLanguage="gl">
        <PlaythroughAcquisitionFields
          {...baseProps}
          defaults={{ extraExpenses: [4.99, 9.99] }}
        />
      </LanguageProvider>
    )

    expect(html).toContain('name="extraExpenses"')
    expect(html).toContain('value="4.99"')
    expect(html).toContain('value="9.99"')
    expect(html).toContain("Engadir gasto")
    expect(html).toContain("2/50")
  })

  it("renders Parcial toggle and percentage input with effective preview for purchase and sale", () => {
    const html = renderToStaticMarkup(
      <LanguageProvider initialLanguage="gl">
        <PlaythroughAcquisitionFields
          {...baseProps}
          defaults={{
            purchasePrice: 50,
            purchaseSharePercent: 50,
            salePrice: 40,
            saleSharePercent: 25,
          }}
        />
      </LanguageProvider>
    )

    expect(html).toContain("Parcial")
    expect(html).toContain('name="purchaseSharePercent"')
    expect(html).toContain('value="50"')
    expect(html).toContain("25,00")
    expect(html).toContain('name="saleSharePercent"')
    expect(html).toContain('value="25"')
    expect(html).toContain("10,00")
  })

  it("shows purchase fields and green Venda button when only purchase has info", () => {
    const html = renderToStaticMarkup(
      <LanguageProvider initialLanguage="gl">
        <PlaythroughAcquisitionFields
          {...baseProps}
          defaults={{ purchasePrice: 29.99 }}
        />
      </LanguageProvider>
    )

    expect(html).toContain('name="purchasePrice"')
    expect(html).not.toContain('name="salePrice"')
    expect(html).toContain("border-emerald-300/60 text-emerald-300")
  })

  it("shows yellow Compra button and sale fields when only sale has info", () => {
    const html = renderToStaticMarkup(
      <LanguageProvider initialLanguage="gl">
        <PlaythroughAcquisitionFields
          {...baseProps}
          defaults={{ salePrice: 15 }}
        />
      </LanguageProvider>
    )

    expect(html).not.toContain('name="purchasePrice"')
    expect(html).toContain('name="salePrice"')
    expect(html).toContain("border-amber-300/60 text-amber-300")
  })

  it("shows both purchase and sale fields when both have info", () => {
    const html = renderToStaticMarkup(
      <LanguageProvider initialLanguage="gl">
        <PlaythroughAcquisitionFields
          {...baseProps}
          defaults={{ purchasePrice: 40, salePrice: 25 }}
        />
      </LanguageProvider>
    )

    expect(html).toContain('name="purchasePrice"')
    expect(html).toContain('name="salePrice"')
    expect(html).not.toContain("border-amber-300/60 text-amber-300")
    expect(html).not.toContain("border-emerald-300/60 text-emerald-300")
  })

  it("renders the Outros tab and dropdown with all four options", () => {
    const html = renderToStaticMarkup(
      <LanguageProvider initialLanguage="gl">
        <PlaythroughAcquisitionFields
          {...baseProps}
          mode="other"
          defaults={{ otherAcquisition: "BORROWED" }}
        />
      </LanguageProvider>
    )

    expect(html).toContain("Outros")
    expect(html).toContain('name="otherAcquisition"')
    expect(html).toContain('value="DOWNLOADED"')
    expect(html).toContain("Descargado")
    expect(html).toContain('value="BORROWED"')
    expect(html).toContain("Préstamo")
    expect(html).toContain('value="FREE"')
    expect(html).toContain("Xogo gratuíto")
    expect(html).toContain('value="ALREADY_OWNED"')
    expect(html).toContain("Xa en propiedade")
    expect(html).toContain("Gastos")
    expect(html).not.toContain('name="purchasePrice"')
  })

  it("shows Gastos inputs in plan and other acquisition modes when expenses exist", () => {
    const planHtml = renderToStaticMarkup(
      <LanguageProvider initialLanguage="gl">
        <PlaythroughAcquisitionFields
          {...baseProps}
          mode="plan"
          defaults={{ planId: "p1", extraExpenses: [9.99] }}
        />
      </LanguageProvider>
    )
    expect(planHtml).toContain('name="planId"')
    expect(planHtml).toContain('name="extraExpenses"')
    expect(planHtml).toContain('value="9.99"')

    const otherHtml = renderToStaticMarkup(
      <LanguageProvider initialLanguage="gl">
        <PlaythroughAcquisitionFields
          {...baseProps}
          mode="other"
          defaults={{ otherAcquisition: "FREE", extraExpenses: [4.99] }}
        />
      </LanguageProvider>
    )
    expect(otherHtml).toContain('name="otherAcquisition"')
    expect(otherHtml).toContain('name="extraExpenses"')
    expect(otherHtml).toContain('value="4.99"')
  })

  it("hides price and store inputs when purchaseGifted or saleGifted is active", () => {
    const html = renderToStaticMarkup(
      <LanguageProvider initialLanguage="gl">
        <PlaythroughAcquisitionFields
          {...baseProps}
          defaults={{ purchaseGifted: true, saleGifted: true }}
        />
      </LanguageProvider>
    )

    expect(html).toContain("Agasallo")
    expect(html).toContain("Físico")
    expect(html).toContain('name="isPhysical" value="true"')
    expect(html).toContain('aria-pressed="true"')
    expect(html).toContain('name="purchaseDate"')
    expect(html).toContain('name="saleDate"')
    expect(html).not.toContain('name="purchasePrice"')
    expect(html).not.toContain('name="purchaseStoreId"')
    expect(html).not.toContain('name="salePrice"')
    expect(html).not.toContain('name="saleStoreId"')
  })

  it("shows the Físico toggle checked by default in the purchase header", () => {
    const html = renderToStaticMarkup(
      <LanguageProvider initialLanguage="gl">
        <PlaythroughAcquisitionFields
          {...baseProps}
          defaults={{ purchasePrice: 39.99 }}
        />
      </LanguageProvider>
    )

    expect(html).toContain("Físico")
    expect(html).toContain('name="isPhysical" value="true"')
    expect(html).toMatch(/aria-pressed="true"[^>]*>[\s\S]*?<span>Físico<\/span>/)
  })

  it("renders the Físico toggle unchecked when defaults.isPhysical is false", () => {
    const html = renderToStaticMarkup(
      <LanguageProvider initialLanguage="gl">
        <PlaythroughAcquisitionFields
          {...baseProps}
          defaults={{ purchasePrice: 39.99, isPhysical: false }}
        />
      </LanguageProvider>
    )

    expect(html).toContain('name="isPhysical" value="false"')
    expect(html).toMatch(/aria-pressed="false"[^>]*>[\s\S]*?<span>Físico<\/span>/)
  })

  it("auto-adjusts Físico based on the selected purchase store", () => {
    const stores = [
      { id: "amazon", name: "Amazon" },
      { id: "fnac", name: "FNAC" },
      { id: "steam", name: "Steam" },
      { id: "app-store", name: "App Store" },
      { id: "play-store", name: "Play Store" },
      { id: "custom", name: "Mi tenda local" },
    ]

    expect(resolvePhysicalForPurchaseStore(stores, "amazon")).toBe(true)
    expect(resolvePhysicalForPurchaseStore(stores, "fnac")).toBe(true)
    expect(resolvePhysicalForPurchaseStore(stores, "custom")).toBe(true)
    expect(resolvePhysicalForPurchaseStore(stores, "steam")).toBe(false)
    expect(resolvePhysicalForPurchaseStore(stores, "app-store")).toBe(false)
    expect(resolvePhysicalForPurchaseStore(stores, "play-store")).toBe(false)
    expect(resolvePhysicalForPurchaseStore(stores, "")).toBeNull()
    expect(resolvePhysicalForPurchaseStore(stores, "unknown")).toBeNull()
  })
})
