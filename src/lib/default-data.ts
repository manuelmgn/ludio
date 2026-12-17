export const DEFAULT_PHYSICAL_STORES = [
  "AliExpress",
  "Amazon",
  "Carrefour",
  "Cash Converters",
  "CeX",
  "eBay",
  "El Corte Inglés",
  "FNAC",
  "GAME",
  "MediaMarkt",
  "Vinted",
  "Wallapop",
] as const

export const DEFAULT_DIGITAL_STORES = [
  "App Store",
  "Epic Games Store",
  "GOG",
  "Humble Bundle",
  "Nintendo eShop",
  "Play Store",
  "PS Store",
  "Steam",
  "Xbox Store",
] as const

const DIGITAL_STORE_SET = new Set(
  DEFAULT_DIGITAL_STORES.map((name) => name.toLowerCase())
)

export function isDefaultDigitalStore(storeName: string | null | undefined): boolean {
  const normalized = storeName?.trim().toLowerCase()
  return Boolean(normalized && DIGITAL_STORE_SET.has(normalized))
}

export const DEFAULT_STORES: string[] = [
  ...DEFAULT_PHYSICAL_STORES,
  ...DEFAULT_DIGITAL_STORES,
].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }))

export const DEFAULT_PLANS = [
  "Apple Arcade",
  "EA Play",
  "Game Pass",
  "GeForce Now",
  "Humble Bundle",
  "Netflix",
  "Nintendo Switch Online",
  "PlayStation Plus",
  "Ubisoft+",
]
