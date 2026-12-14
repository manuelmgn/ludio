import type { Metadata, Viewport } from "next"
import { Suspense } from "react"
import { Inter, JetBrains_Mono, Space_Grotesk, VT323 } from "next/font/google"
import "./globals.css"
import { getAuthenticatedUser } from "@/lib/auth-user"
import { getServerI18n } from "@/lib/i18n-server"
import { LanguageProvider } from "@/contexts/LanguageContext"
import { PwaProvider } from "@/contexts/PwaContext"
import { Navbar } from "@/components/layout/Navbar"
import { BottomNav } from "@/components/layout/BottomNav"
import { NavigationProgress } from "@/components/layout/NavigationProgress"
import { PageTransitionShell } from "@/components/layout/PageTransitionShell"
import { PwaInstallBanner } from "@/components/pwa/PwaInstallBanner"

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#08080d",
  colorScheme: "dark",
}

const appBaseUrl =
  process.env.AUTH_URL ||
  process.env.NEXT_PUBLIC_APP_URL ||
  "http://localhost:5020"

const inter = Inter({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-inter",
})

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-space-grotesk",
})

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains-mono",
})

const vt323 = VT323({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-vt323",
})

export const metadata: Metadata = {
  metadataBase: new URL(appBaseUrl),
  title: {
    default: "Dex — Diario e Colección de Videoxogos",
    template: "%s · Dex",
  },
  applicationName: "Dex",
  description:
    "O teu santuario persoal de videoxogos: biblioteca, partidas, caderno canvas e diario.",
  keywords: [
    "Dex",
    "videoxogos",
    "diario gamer",
    "colección de videoxogos",
    "biblioteca",
    "partidas",
    "canvas",
  ],
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  appleWebApp: {
    capable: true,
    title: "Dex",
    statusBarStyle: "black-translucent",
    startupImage: [
      {
        url: "/pwa/splash?w=1320&h=2868",
        media:
          "(device-width: 440px) and (device-height: 956px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)",
      },
      {
        url: "/pwa/splash?w=1290&h=2796",
        media:
          "(device-width: 430px) and (device-height: 932px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)",
      },
      {
        url: "/pwa/splash?w=1206&h=2622",
        media:
          "(device-width: 402px) and (device-height: 874px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)",
      },
      {
        url: "/pwa/splash?w=1179&h=2556",
        media:
          "(device-width: 393px) and (device-height: 852px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)",
      },
      {
        url: "/pwa/splash?w=1170&h=2532",
        media:
          "(device-width: 390px) and (device-height: 844px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)",
      },
      {
        url: "/pwa/splash?w=1125&h=2436",
        media:
          "(device-width: 375px) and (device-height: 812px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)",
      },
      {
        url: "/pwa/splash?w=1284&h=2778",
        media:
          "(device-width: 428px) and (device-height: 926px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)",
      },
      {
        url: "/pwa/splash?w=1242&h=2688",
        media:
          "(device-width: 414px) and (device-height: 896px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)",
      },
      {
        url: "/pwa/splash?w=828&h=1792",
        media:
          "(device-width: 414px) and (device-height: 896px) and (-webkit-device-pixel-ratio: 2) and (orientation: portrait)",
      },
      {
        url: "/pwa/splash?w=750&h=1334",
        media:
          "(device-width: 375px) and (device-height: 667px) and (-webkit-device-pixel-ratio: 2) and (orientation: portrait)",
      },
      {
        url: "/pwa/splash?w=1668&h=2388",
        media:
          "(device-width: 834px) and (device-height: 1194px) and (-webkit-device-pixel-ratio: 2) and (orientation: portrait)",
      },
      {
        url: "/pwa/splash?w=2048&h=2732",
        media:
          "(device-width: 1024px) and (device-height: 1366px) and (-webkit-device-pixel-ratio: 2) and (orientation: portrait)",
      },
    ],
  },
  other: {
    "mobile-web-app-capable": "yes",
  },
  openGraph: {
    type: "website",
    locale: "gl_ES",
    siteName: "Dex",
    title: "Dex — Diario e Colección de Videoxogos",
    description:
      "O teu santuario persoal de videoxogos: biblioteca, partidas, caderno canvas e diario.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Dex — Diario e Colección de Videoxogos",
    description:
      "O teu santuario persoal de videoxogos: biblioteca, partidas, caderno canvas e diario.",
  },
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const [{ language, t }, isAuthenticated] = await Promise.all([
    getServerI18n(),
    getAuthenticatedUser()
      .then((user) => Boolean(user))
      .catch(() => false),
  ])

  return (
    <html
      lang={language}
      className={`dark ${inter.variable} ${spaceGrotesk.variable} ${jetbrainsMono.variable} ${vt323.variable}`}
    >
      <head>
        <link rel="preconnect" href="https://images.igdb.com" crossOrigin="anonymous" />
      </head>
      <body className="antialiased min-h-dvh bg-background text-foreground flex flex-col font-sans relative selection:bg-primary/35 selection:text-white">
        {/* Global Obsidian Atmospheric Layer (pure radial gradients — zero GPU blur passes) */}
        <div
          aria-hidden="true"
          className="fixed inset-0 -z-20 pointer-events-none overflow-hidden"
        >
          <div className="absolute inset-0 bg-obsidian-grid opacity-75" />
          <div
            className="absolute inset-0"
            style={{
              backgroundImage: [
                "radial-gradient(640px circle at 35% 4%, rgba(147, 51, 234, 0.22), transparent 68%)",
                "radial-gradient(560px circle at 78% 92%, rgba(67, 56, 202, 0.20), transparent 68%)",
                "radial-gradient(420px circle at 4% 54%, rgba(8, 145, 178, 0.12), transparent 66%)",
                "radial-gradient(ellipse at top, transparent 0%, rgba(8, 8, 13, 0.72) 74%, rgba(8, 8, 13, 0.96) 100%)",
              ].join(", "),
            }}
          />
        </div>

        <LanguageProvider initialLanguage={language}>
          <PwaProvider>
            <a
              href="#main-content"
              className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[80] focus:rounded-xl focus:bg-primary focus:px-4 focus:py-2.5 focus:text-sm focus:font-medium focus:text-white focus:shadow-lg"
            >
              {t("skip_to_content")}
            </a>
            <Suspense fallback={null}>
              <NavigationProgress />
            </Suspense>
            {isAuthenticated && <Navbar />}
            <main
              id="main-content"
              tabIndex={-1}
              className={
                isAuthenticated
                  ? "pt-[calc(5.25rem+env(safe-area-inset-top,0px))] sm:pt-[calc(5.75rem+env(safe-area-inset-top,0px))] pb-[calc(6.5rem+env(safe-area-inset-bottom,0px))] md:pb-[calc(2rem+env(safe-area-inset-bottom,0px))] min-h-dvh flex-1 flex flex-col outline-none"
                  : "pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)] min-h-dvh flex-1 flex flex-col outline-none"
              }
            >
              <PageTransitionShell>{children}</PageTransitionShell>
            </main>
            {isAuthenticated && <BottomNav />}
            <PwaInstallBanner />
          </PwaProvider>
        </LanguageProvider>
      </body>
    </html>
  )
}
