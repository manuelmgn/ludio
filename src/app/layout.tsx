import type { Metadata, Viewport } from "next"
import { Suspense } from "react"
import { Gabarito, JetBrains_Mono, Plus_Jakarta_Sans, Sora, VT323 } from "next/font/google"
import "./globals.css"
import { getAuthenticatedUser } from "@/lib/auth-user"
import { getServerI18n } from "@/lib/i18n-server"
import { LanguageProvider } from "@/contexts/LanguageContext"
import { PwaProvider } from "@/contexts/PwaContext"
import { ToastProvider } from "@/contexts/ToastContext"
import { Sidebar } from "@/components/layout/Sidebar"
import { BottomNav } from "@/components/layout/BottomNav"
import { NavigationProgress } from "@/components/layout/NavigationProgress"
import { PageTransitionShell } from "@/components/layout/PageTransitionShell"
import { OfflineStatusPill } from "@/components/pwa/OfflineStatusPill"
import { PullToRefresh } from "@/components/pwa/PullToRefresh"
import { UpdateAvailableBanner } from "@/components/pwa/UpdateAvailableBanner"
import { getLibraryCounts } from "@/lib/queries/library-counts"

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0b0b0e",
  colorScheme: "dark",
}

const appBaseUrl =
  process.env.AUTH_URL ||
  process.env.NEXT_PUBLIC_APP_URL ||
  "http://localhost:5020"

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-plus-jakarta",
})

const gabarito = Gabarito({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-gabarito",
})

const sora = Sora({
  subsets: ["latin"],
  weight: ["500", "600"],
  variable: "--font-sora",
})

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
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
    "O teu santuario persoal de videoxogos: biblioteca, partidas, diario e estatísticas.",
  keywords: [
    "Dex",
    "videoxogos",
    "diario gamer",
    "colección de videoxogos",
    "biblioteca",
    "partidas",
    "estatísticas",
  ],
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  appleWebApp: {
    capable: true,
    title: "Dex",
    statusBarStyle: "black",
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
      {
        url: "/pwa/splash?w=2388&h=1668",
        media:
          "(device-width: 834px) and (device-height: 1194px) and (-webkit-device-pixel-ratio: 2) and (orientation: landscape)",
      },
      {
        url: "/pwa/splash?w=2732&h=2048",
        media:
          "(device-width: 1024px) and (device-height: 1366px) and (-webkit-device-pixel-ratio: 2) and (orientation: landscape)",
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
      "O teu santuario persoal de videoxogos: biblioteca, partidas, diario e estatísticas.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Dex — Diario e Colección de Videoxogos",
    description:
      "O teu santuario persoal de videoxogos: biblioteca, partidas, diario e estatísticas.",
  },
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const [{ language, t }, user] = await Promise.all([
    getServerI18n(),
    getAuthenticatedUser().catch(() => null),
  ])
  const isAuthenticated = Boolean(user)
  const counts = user ? await getLibraryCounts(user.id).catch(() => null) : null

  return (
    <html
      lang={language}
      className={`dark ${plusJakarta.variable} ${gabarito.variable} ${sora.variable} ${jetbrainsMono.variable} ${vt323.variable}`}
    >
      <head>
        <link rel="preconnect" href="https://images.igdb.com" crossOrigin="anonymous" />
        <script
          dangerouslySetInnerHTML={{
            __html:
              'window.addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__dexDeferredInstallPrompt=e;});',
          }}
        />
      </head>
      <body className="antialiased min-h-dvh bg-background text-foreground flex flex-col font-sans relative selection:bg-primary/35 selection:text-white">
        {/* Solid safe-area cap for iOS standalone PWA (prevents translucent status-bar gradient artifacts) */}
        <div
          aria-hidden="true"
          className="md:hidden fixed top-0 inset-x-0 h-[env(safe-area-inset-top,0px)] bg-background z-50 pointer-events-none"
        />
        <LanguageProvider initialLanguage={language}>
          <ToastProvider>
            <PwaProvider
              playingCount={counts?.byStatus?.PLAYING ?? 0}
              isAuthenticated={isAuthenticated}
            >
            <a
              href="#main-content"
              className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[80] focus:rounded-xl focus:bg-primary focus:px-4 focus:py-2.5 focus:text-sm focus:font-medium focus:text-white focus:shadow-lg"
            >
              {t("skip_to_content")}
            </a>
            <Suspense fallback={null}>
              <NavigationProgress />
            </Suspense>
            {user && counts && (
              <Suspense fallback={null}>
                <Sidebar
                  user={{ name: user.displayName || user.username, avatarUrl: user.avatarUrl }}
                  counts={counts}
                />
              </Suspense>
            )}
            <main
              id="main-content"
              tabIndex={-1}
              className={
                isAuthenticated
                  ? "md:pl-60 pt-[env(safe-area-inset-top,0px)] pb-[calc(6.5rem+env(safe-area-inset-bottom,0px))] md:pb-8 min-h-dvh flex-1 flex flex-col outline-none"
                  : "pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)] min-h-dvh flex-1 flex flex-col outline-none"
              }
            >
              <PageTransitionShell>{children}</PageTransitionShell>
            </main>
            {isAuthenticated && <BottomNav />}
            <PullToRefresh />
            <OfflineStatusPill />
            <UpdateAvailableBanner />
            </PwaProvider>
          </ToastProvider>
        </LanguageProvider>
      </body>
    </html>
  )
}
