import { describe, expect, it } from "vitest"
import {
  buildFolderMediaMap,
  findUnreferencedMediaByGame,
  getMediaKindFromPath,
} from "./import-media"

describe("getMediaKindFromPath", () => {
  it("recognizes supported image and video extensions", () => {
    expect(getMediaKindFromPath("captura.PNG")).toBe("image")
    expect(getMediaKindFromPath("clips/partida.MP4")).toBe("video")
    expect(getMediaKindFromPath("clips/partida.webm")).toBe("video")
    expect(getMediaKindFromPath("clips/partida.mov")).toBe("video")
    expect(getMediaKindFromPath("notas.txt")).toBeNull()
  })
})

describe("buildFolderMediaMap", () => {
  it("indexes images and videos by their normalized path below the export root", () => {
    const markdown = new File(["# Juego"], "Juego.md")
    const image = new File(["image"], "cover.png")
    const video = new File(["video"], "clip.mp4")
    Object.defineProperty(image, "webkitRelativePath", { value: "Export/Juego/cover.png" })
    Object.defineProperty(video, "webkitRelativePath", { value: "Export/Juego/clip.mp4" })

    const files = buildFolderMediaMap([markdown, image, video])

    expect([...files.keys()]).toEqual(["Juego/cover.png", "Juego/clip.mp4"])
    expect(files.get("Juego/clip.mp4")).toBe(video)
  })
})

describe("findUnreferencedMediaByGame", () => {
  it("groups only unreferenced files whose resource folder matches one game", () => {
    const groups = findUnreferencedMediaByGame(
      ["Pokemon Esmeralda/cover.png", "Pokemon Esmeralda/extra.mp4", "Pokemon Esmeralda/extra.webp", "root.mov"],
      ["Pokemon Esmeralda/cover.png"],
      [{ id: "pokemon", title: "Pokémon Esmeralda", filename: "Pokemon Esmeralda.md" }]
    )

    expect(groups).toEqual([
      {
        gameId: "pokemon",
        paths: ["Pokemon Esmeralda/extra.mp4", "Pokemon Esmeralda/extra.webp"],
      },
    ])
  })

  it("does not assign a folder when more than one game matches", () => {
    const groups = findUnreferencedMediaByGame(
      ["Juego/extra.mp4"],
      [],
      [
        { id: "one", title: "Juego", filename: "Juego.md" },
        { id: "two", title: "Juego", filename: "Juego copia.md" },
      ]
    )

    expect(groups).toEqual([])
  })
})
