import { describe, expect, it } from "vitest"
import {
  cleanSearchQuery,
  normalizePlatformName,
  parseBearPrice,
  parseFlexibleDate,
  parseMarkdownGameFile,
} from "./markdown-importer"

describe("parseMarkdownGameFile", () => {
  it("extracts YAML frontmatter and markdown notes", () => {
    const md = `---
title: Hollow Knight
status: Completado
platform: Nintendo Switch
rating: 5
price: 14,99 €
store: Nintendo eShop
favorite: true
ownership: Possuído
---

Obra mestra absoluta.`

    const parsed = parseMarkdownGameFile("hk.md", md)
    expect(parsed.format).toBe("yaml")
    expect(parsed.title).toBe("Hollow Knight")
    expect(parsed.isFavorite).toBe(true)
    expect(parsed.ownership).toBe("OWNED")
    expect(parsed.quickNotes).toBe("Obra mestra absoluta.")
    expect(parsed.playthroughs).toHaveLength(1)
    expect(parsed.playthroughs[0]).toMatchObject({
      status: "COMPLETED",
      platform: "Nintendo Switch",
      rating: 5,
      purchasePrice: 14.99,
      storeName: "Nintendo eShop",
    })
  })

  it("falls back to heading or filename when frontmatter is absent", () => {
    const parsed = parseMarkdownGameFile("celeste_notes.md", "# Celeste\n\nGran xogo.")
    expect(parsed.format).toBe("plain")
    expect(parsed.title).toBe("Celeste")
    expect(parsed.playthroughs[0].status).toBe("NOT_STARTED")
  })

  it("parses a full Bear note (Anuto TD) with gallery warning and year fallback", () => {
    const md = `# Anuto TD
## Dados

![](image.png)

- #Videojogos/Consola/Android
- #Videojogos/Estado/Infinito
- #Videojogos/Valoração/5
- #Videojogos/Possesão/Descarregado
- #Videojogos/Possesão/F-Droid
- #Ano/2016
- #Ano/2017
- #Ano/2023
- #Videojogos/Tags/Tower-Defense
- Preço (€): 0
- Data de compra: 
- Data de início: 
- Data de fim: 

## Anotações

Mapa favorito: espiral.

## Críticas e comentários

Levo MUITOS anos jogando a isto.

## Galeria

![](image%202.png)
![](image%203.png)`

    const parsed = parseMarkdownGameFile("Anuto TD.md", md)
    expect(parsed.format).toBe("bear")
    expect(parsed.title).toBe("Anuto TD")
    expect(parsed.ownership).toBe("DOWNLOADED")
    expect(parsed.quickNotes).toBe("Mapa favorito: espiral.")
    expect(parsed.galleryMediaCount).toBe(2)
    expect(parsed.coverImagePath).toBe("image.png")
    expect(parsed.galleryImagePaths).toEqual(["image 2.png", "image 3.png"])
    expect(parsed.noteImagePaths).toEqual([])
    expect(parsed.reviewImagePaths).toEqual([])
    expect(parsed.reviewImageMode).toBe("none")
    expect(parsed.warnings.some((w) => w.code === "gallery_images_skipped")).toBe(false)
    expect(parsed.playthroughs).toHaveLength(1)
    expect(parsed.playthroughs[0]).toMatchObject({
      status: "INFINITE",
      platform: "iOS / Android",
      rating: 5,
      startDate: "2016",
      endDate: null, // INFINITE should not auto-fill endDate
      purchasePrice: 0,
      storeName: "F-Droid",
      review: "Levo MUITOS anos jogando a isto.",
    })
  })

  it("maps Deixado to ABANDONED and Completado + Infinito to INFINITE without warning", () => {
    const deixado = parseMarkdownGameFile(
      "kcd.md",
      `# Kingdom Come Deliverance (PC)
- #Videojogos/Consola/PC
- #Videojogos/Estado/Deixado
- #Videojogos/Possesão/Possuído
- #Videojogos/Possesão/Steam
- #Ano/2021
- Preço (€): 11.99
- Data de compra: 2021-02-11`
    )
    expect(deixado.searchQuery).toBe("Kingdom Come Deliverance")
    expect(deixado.playthroughs[0].status).toBe("ABANDONED")
    expect(deixado.playthroughs[0].purchaseDate).toBe("2021-02-11")
    expect(deixado.playthroughs[0].startDate).toBe("2021")
    expect(deixado.playthroughs[0].endDate).toBe("2021")

    const compInf = parseMarkdownGameFile(
      "mini.md",
      `# Mini Metro
- #Videojogos/Consola/Android
- #Videojogos/Estado/Completado
- #Videojogos/Estado/Infinito`
    )
    expect(compInf.playthroughs[0].status).toBe("INFINITE")
    expect(compInf.warnings.some((w) => w.code === "ambiguous_status")).toBe(false)

    const abanInf = parseMarkdownGameFile(
      "banished.md",
      `# Banished
- #Videojogos/Consola/PC
- #Videojogos/Estado/Abandonado
- #Videojogos/Estado/Infinito`
    )
    expect(abanInf.playthroughs[0].status).toBe("ABANDONED")
    expect(abanInf.warnings.some((w) => w.code === "ambiguous_status")).toBe(true)
  })

  it("collapses Consola + Emulador into single Emulador playthrough, but splits 2 real consoles", () => {
    const emu = parseMarkdownGameFile(
      "Pokemon Esmeralda.md",
      `# Pokemon Esmeralda
## ![](Pokemon%20Esmeralda/cover.jpeg)
- #Videojogos/Consola/GBA
- #Videojogos/Consola/Emulador
- #Videojogos/Estado/Completado
- #Videojogos/Valoração/3`
    )
    expect(emu.playthroughs).toHaveLength(1)
    expect(emu.playthroughs[0].platform).toBe("Emulador")
    expect(emu.warnings.some((w) => w.code === "multiple_playthroughs")).toBe(false)

    const dual = parseMarkdownGameFile(
      "Prison Architect.md",
      `# Prison Architect
- #Videojogos/Consola/PC
- #Videojogos/Consola/PS5
- #Videojogos/Estado/Completado`
    )
    expect(dual.playthroughs).toHaveLength(2)
    expect(dual.playthroughs.map((p) => p.platform)).toEqual(["PC", "PlayStation 5"])
    expect(dual.warnings.some((w) => w.code === "multiple_playthroughs")).toBe(true)
  })

  it("splits multiple ratings into multiple playthroughs", () => {
    const md = `# Test Game
- #Videojogos/Consola/PS5
- #Videojogos/Valoração/4
- #Videojogos/Valoração/5
- #Videojogos/Estado/Completado`

    const parsed = parseMarkdownGameFile("test.md", md)
    expect(parsed.playthroughs).toHaveLength(2)
    expect(parsed.playthroughs.map((p) => p.rating)).toEqual([4, 5])
  })

  it("parses purchase - sale prices and marks SOLD, and flags invalid prices/dates", () => {
    const md = `# Assassin's Creed Mirage
## Dados
- #Videojogos/Consola/PS5
- #Videojogos/Estado/Completado
- #Videojogos/Possesão/Amazon
- #Videojogos/Possesão/Vendido
- Preço (€): 29.95 - 15 = 15€
- Data de compra: June 24, 2021
- Data de início: 15/04/2025
- Data de fim: Desconhecida: fevereiro do 25?`

    const parsed = parseMarkdownGameFile("mirage.md", md)
    expect(parsed.ownership).toBe("SOLD")
    expect(parsed.playthroughs[0]).toMatchObject({
      purchasePrice: 29.95,
      salePrice: 15,
      storeName: "Amazon",
      purchaseDate: "2021-06-24",
      startDate: "2025-04-15",
      endDate: null,
    })
    expect(parsed.warnings.some((w) => w.code === "invalid_end_date")).toBe(true)
  })

  it("maps PS-Plus to PlayStation Plus plan and SUBSCRIPTION ownership", () => {
    const md = `# Stray
- #Videojogos/Consola/PS5
- #Videojogos/Estado/Completado
- #Videojogos/Possesão/PS-Plus
- #Videojogos/Favoritos`

    const parsed = parseMarkdownGameFile("Stray.md", md)
    expect(parsed.isFavorite).toBe(true)
    expect(parsed.ownership).toBe("SUBSCRIPTION")
    expect(parsed.playthroughs[0].includedInPlan).toBe(true)
    expect(parsed.playthroughs[0].planName).toBe("PlayStation Plus")
  })

  it("preserves trailing extra headings when ## Anotações is absent", () => {
    const md = `# EA FC 26
#Videojogos/Consola/PS5
- #Videojogos/Estado/Infinito
- Preço (€): 11.9f

# Ordes
## Season 2
- GK Brughmans`

    const parsed = parseMarkdownGameFile("EA FC 26.md", md)
    expect(parsed.title).toBe("EA FC 26")
    expect(parsed.playthroughs[0].platform).toBe("PlayStation 5")
    expect(parsed.warnings.some((w) => w.code === "invalid_price" && w.rawValue === "11.9f")).toBe(true)
    expect(parsed.quickNotes).toContain("# Ordes")
    expect(parsed.quickNotes).toContain("## Season 2")
  })

  it("extracts and URL-decodes cover, gallery, notes and cover-heading image paths", () => {
    const md = `# Juego con espacios
## ![](Juego%20con%20espacios/cover%201.jpeg)

- #Videojogos/Consola/PC
- #Videojogos/Estado/Completado

## Anotações

Texto con imaxe ![](Juego%20con%20espacios/nota%201.png) e repetida ![](Juego%20con%20espacios/nota%201.png).

## Galeria

![](Juego%20con%20espacios/galeria%201.png)
![](Juego%20con%20espacios/galeria%202.webp)
![](Juego%20con%20espacios/galeria%201.png)`

    const parsed = parseMarkdownGameFile("Juego con espacios.md", md)
    expect(parsed.coverImagePath).toBe("Juego con espacios/cover 1.jpeg")
    expect(parsed.galleryImagePaths).toEqual([
      "Juego con espacios/galeria 1.png",
      "Juego con espacios/galeria 2.webp",
    ])
    expect(parsed.noteImagePaths).toEqual(["Juego con espacios/nota 1.png"])
    expect(parsed.reviewImagePaths).toEqual([])
    expect(parsed.reviewImageMode).toBe("none")
  })

  it("moves review images without prose to the gallery", () => {
    const md = `# Solo capturas
- #Videojogos/Consola/PC
- #Videojogos/Estado/Completado

## Críticas e comentários

### Capturas

![](Solo%20capturas/una.png)
![](Solo%20capturas/dos.png)`

    const parsed = parseMarkdownGameFile("Solo capturas.md", md)
    expect(parsed.reviewImageMode).toBe("none")
    expect(parsed.reviewImagePaths).toEqual([])
    expect(parsed.galleryImagePaths).toEqual(["Solo capturas/una.png", "Solo capturas/dos.png"])
    expect(parsed.galleryMediaCount).toBe(2)
    expect(parsed.playthroughs[0].review).toBeNull()
    expect(parsed.warnings.some((w) => w.code === "review_has_images")).toBe(false)
  })

  it("flags mixed prose and images in review as journal_review with review_has_images warning", () => {
    const md = `# Reseña ilustrada
- #Videojogos/Consola/PS5
- #Videojogos/Estado/Completado

## Críticas e comentários

![](Rese%C3%B1a%20ilustrada/uno.png)
*Primeiro pé de foto*

Un párrafo longo contando a miña experiencia co xogo.

![](Rese%C3%B1a%20ilustrada/dos.png)
*Derradeiro pé de foto*`

    const parsed = parseMarkdownGameFile("Reseña ilustrada.md", md)
    expect(parsed.reviewImageMode).toBe("journal_review")
    expect(parsed.reviewImagePaths).toEqual([
      "Reseña ilustrada/uno.png",
      "Reseña ilustrada/dos.png",
    ])
    expect(parsed.galleryImagePaths).toEqual([])
    expect(parsed.warnings.some((w) => w.code === "review_has_images" && w.rawValue === "2")).toBe(
      true
    )
    expect(parsed.playthroughs[0].review).toContain("Un párrafo longo")
    expect(parsed.playthroughs[0].review).toContain("![](Rese%C3%B1a%20ilustrada/uno.png)")
  })
  it("routes video attachments to the gallery and never uses them as a cover", () => {
    const md = `# Juego con vídeo
## ![](Juego%20con%20v%C3%ADdeo/clip-portada.mp4)
## ![](Juego%20con%20v%C3%ADdeo/cover.png)
- #Videojogos/Consola/PC

## Galeria

![](Juego%20con%20v%C3%ADdeo/clip.mp4)
![](Juego%20con%20v%C3%ADdeo/clip.webm)
![](Juego%20con%20v%C3%ADdeo/clip.mp4)`

    const parsed = parseMarkdownGameFile("Juego con vídeo.md", md)

    expect(parsed.coverImagePath).toBe("Juego con vídeo/cover.png")
    expect(parsed.galleryVideoPaths).toEqual([
      "Juego con vídeo/clip-portada.mp4",
      "Juego con vídeo/clip.mp4",
      "Juego con vídeo/clip.webm",
    ])
    expect(parsed.galleryMediaCount).toBe(3)
  })

  it("removes video embeds from notes and reviews before importing them into the gallery", () => {
    const md = `# Vídeo en texto
- #Videojogos/Consola/PC

## Anotações

Texto previo.

![](Video%20en%20texto/nota.mov)

## Críticas e comentarios

![](Video%20en%20texto/review.mp4)`

    const parsed = parseMarkdownGameFile("Video en texto.md", md)

    expect(parsed.quickNotes).toBe("Texto previo.")
    expect(parsed.noteImagePaths).toEqual([])
    expect(parsed.reviewImagePaths).toEqual([])
    expect(parsed.playthroughs[0].review).toBeNull()
    expect(parsed.galleryVideoPaths).toEqual([
      "Video en texto/nota.mov",
      "Video en texto/review.mp4",
    ])
  })
  it("extracts Bear video links, paths with parentheses, and ignores remote URLs", () => {
    const md = `# Super Mario World (SNES)
- #Videojogos/Consola/PC
- #Videojogos/Estado/Completado

## Notas
![](Super Mario World (SNES)/shot (1).png)
[boss.mp4](Super Mario World (SNES)/boss (1).mp4)
![](https://example.com/remote.png)
[Guía](https://example.com/guide)`

    const parsed = parseMarkdownGameFile("Super Mario World (SNES).md", md)
    expect(parsed.noteImagePaths).toEqual(["Super Mario World (SNES)/shot (1).png"])
    expect(parsed.galleryVideoPaths).toEqual(["Super Mario World (SNES)/boss (1).mp4"])
    expect(parsed.quickNotes).not.toContain("boss (1).mp4")
    expect(parsed.quickNotes).toContain("[Guía](https://example.com/guide)")
  })
})

describe("helper parsers", () => {
  it("normalizes platform abbreviations", () => {
    expect(normalizePlatformName("PS5")).toEqual({ name: "PlayStation 5", unknown: false })
    expect(normalizePlatformName("Switch")).toEqual({ name: "Nintendo Switch", unknown: false })
    expect(normalizePlatformName("Switch 2")).toEqual({ name: "Nintendo Switch 2", unknown: false })
    expect(normalizePlatformName("GBA")).toEqual({ name: "Game Boy Advance", unknown: false })
    expect(normalizePlatformName("NDS")).toEqual({ name: "Nintendo DS", unknown: false })
    expect(normalizePlatformName("N3DS")).toEqual({ name: "Nintendo 3DS", unknown: false })
    expect(normalizePlatformName("N64")).toEqual({ name: "Nintendo 64", unknown: false })
    expect(normalizePlatformName("Desconhecida")).toEqual({ name: "PC", unknown: true })
  })

  it("parses flexible dates and flags invalid ones", () => {
    expect(parseFlexibleDate("2024-09-21")).toEqual({ value: "2024-09-21" })
    expect(parseFlexibleDate("15/04/2025")).toEqual({ value: "2025-04-15" })
    expect(parseFlexibleDate("June 24, 2021")).toEqual({ value: "2021-06-24" })
    expect(parseFlexibleDate("2021-10-..")).toEqual({ value: "2021-10" })
    expect(parseFlexibleDate("(Com a PS5)")).toEqual({ value: null, invalidRaw: "(Com a PS5)" })
  })

  it("parses Bear price expressions", () => {
    expect(parseBearPrice("29.95 - 15 = 15€")).toEqual({ purchasePrice: 29.95, salePrice: 15 })
    expect(parseBearPrice("0 - 25")).toEqual({ purchasePrice: 0, salePrice: 25 })
    expect(parseBearPrice("3.49 - 6 = -2.51€ (ganhados)")).toEqual({ purchasePrice: 3.49, salePrice: 6 })
    expect(parseBearPrice("11.9f")).toEqual({ purchasePrice: null, salePrice: null, invalidRaw: "11.9f" })
  })

  it("strips trailing platform suffix from search query", () => {
    expect(cleanSearchQuery("Kingdom Come Deliverance (PS5)")).toBe("Kingdom Come Deliverance")
    expect(cleanSearchQuery("Hollow Knight")).toBe("Hollow Knight")
  })

  it("parses companions, saleDate, saleStore and plan in Bear and YAML formats", () => {
    const bear = parseMarkdownGameFile(
      "it-takes-two.md",
      `# It Takes Two
- #Videojogos/Consola/PS5
- #Videojogos/Estado/Completado
- Preço (€): 39.99 - 20 = 19.99€
- Data de compra: 15/04/2024
- Data de venda: 20/08/2024
- Compañía: Ana, Brais`
    )
    expect(bear.playthroughs[0]).toMatchObject({
      companions: ["Ana", "Brais"],
      purchaseDate: "2024-04-15",
      saleDate: "2024-08-20",
      purchasePrice: 39.99,
      salePrice: 20,
    })

    const yaml = parseMarkdownGameFile(
      "portal2.md",
      `---
title: Portal 2
platform: PC
status: completed
companions: Carlos, Marta
sale_price: 12.5
sale_store: Wallapop
sale_date: 2025-03-10
plan: Game Pass
---
Co-op genial.`
    )
    expect(yaml.playthroughs[0]).toMatchObject({
      companions: ["Carlos", "Marta"],
      salePrice: 12.5,
      saleStoreName: "Wallapop",
      saleDate: "2025-03-10",
      includedInPlan: true,
      planName: "Game Pass",
    })
  })
})
