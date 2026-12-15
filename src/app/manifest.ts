import type { MetadataRoute } from "next"

type ExtendedManifest = MetadataRoute.Manifest & {
  launch_handler?: {
    client_mode: "auto" | "focus-existing" | "navigate-existing" | "navigate-new" | string[]
  }
  share_target?: {
    action: string
    method?: "GET" | "POST"
    enctype?: string
    params: {
      title?: string
      text?: string
      url?: string
    }
  }
  file_handlers?: Array<{
    action: string
    accept: Record<string, string[]>
  }>
}

export default function manifest(): ExtendedManifest {
  return {
    id: "/",
    name: "Dex — Diario e Colección de Videoxogos",
    short_name: "Dex",
    description:
      "O teu santuario persoal de videoxogos: biblioteca, partidas, diario e estatísticas.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "any",
    background_color: "#0b0b0e",
    theme_color: "#0b0b0e",
    dir: "ltr",
    lang: "gl",
    categories: ["games", "entertainment", "lifestyle"],
    launch_handler: {
      client_mode: "focus-existing",
    },
    share_target: {
      action: "/search",
      method: "GET",
      params: {
        title: "q",
        text: "q",
        url: "q",
      },
    },
    file_handlers: [
      {
        action: "/settings",
        accept: {
          "application/json": [".json"],
          "text/markdown": [".md"],
        },
      },
    ],
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Buscar xogos",
        short_name: "Buscar",
        description: "Busca calquera videoxogo na base de datos",
        url: "/search",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "A miña biblioteca",
        short_name: "Biblioteca",
        description: "Explora a túa colección persoal de xogos",
        url: "/library",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "Estatísticas e economía",
        short_name: "Estatísticas",
        description: "Estatísticas, economía e actividade recente",
        url: "/stats",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
    ],
    screenshots: [
      {
        src: "/pwa/screenshot?type=narrow",
        sizes: "1080x1920",
        type: "image/png",
        form_factor: "narrow",
        label: "Dex en móbil — Biblioteca, diario e partidas",
      },
      {
        src: "/pwa/screenshot?type=wide",
        sizes: "1920x1080",
        type: "image/png",
        form_factor: "wide",
        label: "Dex en escritorio e tablet — O teu santuario gamer",
      },
    ],
  }
}
