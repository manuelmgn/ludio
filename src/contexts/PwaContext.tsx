"use client"

import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useCallback,
  useSyncExternalStore,
} from "react"

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[]
  readonly userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>
  prompt(): Promise<void>
}

interface NavigatorWithPwa extends Navigator {
  standalone?: boolean
  install?: (options?: { manifest?: string; manifestId?: string }) => Promise<void>
}

declare global {
  interface Window {
    __dexDeferredInstallPrompt?: BeforeInstallPromptEvent | null
  }
}

export type InstallOutcome = "installed" | "dismissed" | "error" | "unavailable"

interface PwaContextValue {
  isStandalone: boolean
  isOnline: boolean
  canInstallPrompt: boolean
  isIOSInstallable: boolean
  isInstalling: boolean
  hasUpdate: boolean
  triggerInstall: () => Promise<InstallOutcome>
  applyUpdate: () => void
  dismissUpdate: () => void
  clearUserCache: () => Promise<void>
  clearOfflineCache: () => Promise<void>
}

const PwaContext = createContext<PwaContextValue | undefined>(undefined)

const subscribeNever = () => () => {}

function subscribeOnline(callback: () => void) {
  window.addEventListener("online", callback)
  window.addEventListener("offline", callback)
  return () => {
    window.removeEventListener("online", callback)
    window.removeEventListener("offline", callback)
  }
}

function getOnlineSnapshot() {
  return navigator.onLine
}

function getOnlineServerSnapshot() {
  return true
}

function subscribeStandalone(callback: () => void) {
  const queries = [
    window.matchMedia("(display-mode: standalone)"),
    window.matchMedia("(display-mode: minimal-ui)"),
    window.matchMedia("(display-mode: window-controls-overlay)"),
  ]
  for (const mq of queries) {
    mq.addEventListener("change", callback)
  }
  window.addEventListener("appinstalled", callback)
  return () => {
    for (const mq of queries) {
      mq.removeEventListener("change", callback)
    }
    window.removeEventListener("appinstalled", callback)
  }
}

export function detectStandalone(): boolean {
  const nav = navigator as NavigatorWithPwa
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: minimal-ui)").matches ||
    window.matchMedia("(display-mode: window-controls-overlay)").matches ||
    nav.standalone === true
  )
}

export function detectIOS(): boolean {
  const ua = navigator.userAgent
  const isClassicIOS = /iPad|iPhone|iPod/.test(ua)
  const isIPadOS = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1
  return isClassicIOS || isIPadOS
}

function detectWebInstall(): boolean {
  const nav = navigator as NavigatorWithPwa
  return typeof nav.install === "function"
}

const SHOULD_REGISTER_SW =
  process.env.NODE_ENV === "production" ||
  process.env.NEXT_PUBLIC_ENABLE_SW_DEV === "true"

async function deleteCachesBySuffix(suffixes: string[]) {
  if (typeof window === "undefined" || !("caches" in window)) return
  const keys = await window.caches.keys()
  await Promise.all(
    keys
      .filter((key) => suffixes.some((suffix) => key.endsWith(suffix)))
      .map((key) => window.caches.delete(key))
  )
}

async function postSwMessage(message: { type: string }) {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return
  const registration = await navigator.serviceWorker.getRegistration("/")
  const worker =
    navigator.serviceWorker.controller ||
    registration?.active ||
    registration?.waiting
  worker?.postMessage(message)
}

export function PwaProvider({
  children,
  playingCount = 0,
}: {
  children: React.ReactNode
  playingCount?: number
}) {
  const isOnline = useSyncExternalStore(
    subscribeOnline,
    getOnlineSnapshot,
    getOnlineServerSnapshot
  )
  const isStandalone = useSyncExternalStore(
    subscribeStandalone,
    detectStandalone,
    () => false
  )
  const isIOS = useSyncExternalStore(subscribeNever, detectIOS, () => false)
  const supportsWebInstall = useSyncExternalStore(
    subscribeNever,
    detectWebInstall,
    () => false
  )

  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(
    () => (typeof window !== "undefined" ? window.__dexDeferredInstallPrompt ?? null : null)
  )
  const [isInstalling, setIsInstalling] = useState(false)
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null)
  const [updateDismissed, setUpdateDismissed] = useState(false)
  const reloadingRef = useRef(false)

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      if (!SHOULD_REGISTER_SW) {
        // Avoid stale SW caches interfering with HMR in local development
        navigator.serviceWorker.getRegistrations().then((registrations) => {
          for (const reg of registrations) {
            reg.unregister().catch(() => {})
          }
        })
      } else {
        let registrationRef: ServiceWorkerRegistration | undefined

        const onControllerChange = () => {
          if (reloadingRef.current) return
          reloadingRef.current = true
          window.location.reload()
        }

        navigator.serviceWorker.addEventListener("controllerchange", onControllerChange)

        navigator.serviceWorker
          .register("/sw.js", {
            scope: "/",
            updateViaCache: "none",
          })
          .then((registration) => {
            registrationRef = registration
            if (registration.waiting && navigator.serviceWorker.controller) {
              setWaitingWorker(registration.waiting)
              setUpdateDismissed(false)
            }

            registration.addEventListener("updatefound", () => {
              const installing = registration.installing
              if (!installing) return
              installing.addEventListener("statechange", () => {
                if (
                  installing.state === "installed" &&
                  navigator.serviceWorker.controller
                ) {
                  setWaitingWorker(installing)
                  setUpdateDismissed(false)
                }
              })
            })
          })
          .catch((err) => {
            console.warn("[PWA] Service Worker registration failed:", err)
          })

        const handleVisibilityChange = () => {
          if (document.visibilityState === "visible") {
            registrationRef?.update().catch(() => {})
          }
        }
        document.addEventListener("visibilitychange", handleVisibilityChange)

        return () => {
          navigator.serviceWorker.removeEventListener(
            "controllerchange",
            onControllerChange
          )
          document.removeEventListener("visibilitychange", handleVisibilityChange)
        }
      }
    }
  }, [])

  useEffect(() => {
    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault()
      const promptEvent = event as BeforeInstallPromptEvent
      window.__dexDeferredInstallPrompt = promptEvent
      setDeferredPrompt(promptEvent)
    }

    const handleAppInstalled = () => {
      window.__dexDeferredInstallPrompt = null
      setDeferredPrompt(null)
    }

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt)
    window.addEventListener("appinstalled", handleAppInstalled)

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt)
      window.removeEventListener("appinstalled", handleAppInstalled)
    }
  }, [])

  // Sync App Badging API with currently playing count when running standalone
  useEffect(() => {
    const nav = navigator as NavigatorWithPwa
    if (!isStandalone || typeof nav.setAppBadge !== "function") return

    if (playingCount > 0) {
      nav.setAppBadge(playingCount).catch(() => {})
    } else if (typeof nav.clearAppBadge === "function") {
      nav.clearAppBadge().catch(() => {})
    }
  }, [isStandalone, playingCount])

  const triggerInstall = useCallback(async (): Promise<InstallOutcome> => {
    if (isInstalling) return "unavailable"
    const nav = navigator as NavigatorWithPwa

    setIsInstalling(true)
    try {
      if (typeof nav.install === "function") {
        await nav.install()
        window.__dexDeferredInstallPrompt = null
        setDeferredPrompt(null)
        return "installed"
      }

      if (deferredPrompt) {
        const promptEvent = deferredPrompt
        window.__dexDeferredInstallPrompt = null
        setDeferredPrompt(null)
        await promptEvent.prompt()
        const { outcome } = await promptEvent.userChoice
        if (outcome === "accepted") {
          return "installed"
        }
        return "dismissed"
      }

      return "unavailable"
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return "dismissed"
      }
      console.error("[PWA] Install failed:", error)
      return "error"
    } finally {
      setIsInstalling(false)
    }
  }, [deferredPrompt, isInstalling])

  const applyUpdate = useCallback(() => {
    if (!waitingWorker) return
    waitingWorker.postMessage({ type: "SKIP_WAITING" })
  }, [waitingWorker])

  const dismissUpdate = useCallback(() => {
    setUpdateDismissed(true)
  }, [])

  const clearUserCache = useCallback(async () => {
    await postSwMessage({ type: "CLEAR_USER_CACHE" })
    await deleteCachesBySuffix(["-uploads", "-pages"])
  }, [])

  const clearOfflineCache = useCallback(async () => {
    await postSwMessage({ type: "CLEAR_OFFLINE_CACHE" })
    await deleteCachesBySuffix(["-images", "-uploads", "-pages"])
  }, [])

  const canInstallPrompt = !isStandalone && (supportsWebInstall || deferredPrompt !== null)
  const isIOSInstallable = !isStandalone && isIOS && !canInstallPrompt
  const hasUpdate = waitingWorker !== null && !updateDismissed

  const value = useMemo<PwaContextValue>(
    () => ({
      isStandalone,
      isOnline,
      canInstallPrompt,
      isIOSInstallable,
      isInstalling,
      hasUpdate,
      triggerInstall,
      applyUpdate,
      dismissUpdate,
      clearUserCache,
      clearOfflineCache,
    }),
    [
      isStandalone,
      isOnline,
      canInstallPrompt,
      isIOSInstallable,
      isInstalling,
      hasUpdate,
      triggerInstall,
      applyUpdate,
      dismissUpdate,
      clearUserCache,
      clearOfflineCache,
    ]
  )

  return <PwaContext.Provider value={value}>{children}</PwaContext.Provider>
}

export function usePwa() {
  const ctx = useContext(PwaContext)
  if (!ctx) {
    throw new Error("usePwa must be used within a PwaProvider")
  }
  return ctx
}
