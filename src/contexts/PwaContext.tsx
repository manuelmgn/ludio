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
export type PushPermissionState = NotificationPermission | "unsupported"
export type PushTestOutcome = "sent" | "local" | "unconfigured" | "denied" | "error"

interface PwaContextValue {
  isStandalone: boolean
  isOnline: boolean
  canInstallPrompt: boolean
  isIOSInstallable: boolean
  isInstalling: boolean
  hasUpdate: boolean
  isPersistentStorage: boolean
  notificationPermission: PushPermissionState
  isPushSupported: boolean
  isPushSubscribed: boolean
  isPushConfigured: boolean
  isPushBusy: boolean
  triggerInstall: () => Promise<InstallOutcome>
  applyUpdate: () => void
  dismissUpdate: () => void
  clearUserCache: () => Promise<void>
  clearOfflineCache: () => Promise<void>
  enablePushNotifications: () => Promise<boolean>
  disablePushNotifications: () => Promise<void>
  sendTestNotification: () => Promise<PushTestOutcome>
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

function detectPushSupported(): boolean {
  return (
    "Notification" in window &&
    "serviceWorker" in navigator &&
    "PushManager" in window
  )
}

function subscribeNotificationPermission(callback: () => void) {
  window.addEventListener("dex:notification-permission", callback)
  document.addEventListener("visibilitychange", callback)
  return () => {
    window.removeEventListener("dex:notification-permission", callback)
    document.removeEventListener("visibilitychange", callback)
  }
}

function getNotificationPermissionSnapshot(): PushPermissionState {
  return "Notification" in window ? Notification.permission : "unsupported"
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/")
  const rawData = window.atob(base64)
  const outputArray = new Uint8Array(rawData.length)
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i)
  }
  return outputArray
}

const SHOULD_REGISTER_SW =
  process.env.NODE_ENV === "production" ||
  process.env.NEXT_PUBLIC_ENABLE_SW_DEV === "true"

const SW_URL = process.env.NEXT_PUBLIC_APP_BUILD_ID
  ? `/sw.js?v=${encodeURIComponent(process.env.NEXT_PUBLIC_APP_BUILD_ID)}`
  : "/sw.js"

async function deleteCachesBySuffix(suffixes: string[]) {
  if (typeof window === "undefined" || !("caches" in window)) return
  const keys = await window.caches.keys()
  await Promise.all(
    keys
      .filter((key) => suffixes.some((suffix) => key.endsWith(suffix)))
      .map((key) => window.caches.delete(key))
  )
}

async function postSwMessage(message: Record<string, unknown>) {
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
  isAuthenticated = false,
}: {
  children: React.ReactNode
  playingCount?: number
  isAuthenticated?: boolean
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
  const isPushSupported = useSyncExternalStore(
    subscribeNever,
    detectPushSupported,
    () => false
  )
  const notificationPermission = useSyncExternalStore(
    subscribeNotificationPermission,
    getNotificationPermissionSnapshot,
    () => "unsupported" as PushPermissionState
  )

  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(
    () => (typeof window !== "undefined" ? window.__dexDeferredInstallPrompt ?? null : null)
  )
  const [isInstalling, setIsInstalling] = useState(false)
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null)
  const [updateDismissed, setUpdateDismissed] = useState(false)
  const [isPersistentStorage, setIsPersistentStorage] = useState(false)
  const [isPushSubscribed, setIsPushSubscribed] = useState(false)
  const [isPushConfigured, setIsPushConfigured] = useState(
    Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY)
  )
  const [isPushBusy, setIsPushBusy] = useState(false)
  const reloadingRef = useRef(false)
  const warmedRef = useRef(false)

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      if (!SHOULD_REGISTER_SW) {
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
          .register(SW_URL, {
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

  // Warm up core authenticated routes in the background once online
  useEffect(() => {
    if (!SHOULD_REGISTER_SW || !isAuthenticated || !isOnline || warmedRef.current) return
    warmedRef.current = true
    const timer = setTimeout(() => {
      postSwMessage({
        type: "WARM_ROUTES",
        urls: ["/", "/library", "/stats"],
      }).catch(() => {})
    }, 2500)
    return () => clearTimeout(timer)
  }, [isAuthenticated, isOnline])

  // Request persistent storage when installed as standalone
  useEffect(() => {
    if (typeof navigator === "undefined" || !navigator.storage?.persisted) return
    navigator.storage
      .persisted()
      .then(async (persisted) => {
        if (persisted) {
          setIsPersistentStorage(true)
          return
        }
        if (isStandalone && navigator.storage.persist) {
          const granted = await navigator.storage.persist()
          setIsPersistentStorage(granted)
        }
      })
      .catch(() => {})
  }, [isStandalone])

  // Detect push subscription status & server VAPID config
  useEffect(() => {
    if (typeof window === "undefined") return
    const hasPushApi = "serviceWorker" in navigator && "PushManager" in window

    if (hasPushApi && SHOULD_REGISTER_SW) {
      navigator.serviceWorker.ready
        .then((reg) => reg.pushManager.getSubscription())
        .then((sub) => setIsPushSubscribed(Boolean(sub)))
        .catch(() => {})
    }

    if (isAuthenticated && hasPushApi) {
      fetch("/api/push/vapid-public-key")
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data && typeof data.configured === "boolean") {
            setIsPushConfigured(data.configured)
          }
        })
        .catch(() => {})
    }
  }, [isAuthenticated])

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

  const enablePushNotifications = useCallback(async (): Promise<boolean> => {
    if (typeof window === "undefined" || !("Notification" in window)) return false
    setIsPushBusy(true)
    try {
      const permission = await Notification.requestPermission()
      window.dispatchEvent(new Event("dex:notification-permission"))
      if (permission !== "granted") return false

      if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
        return false
      }

      const keyRes = await fetch("/api/push/vapid-public-key")
      if (!keyRes.ok) return false
      const keyData = (await keyRes.json()) as {
        publicKey: string | null
        configured: boolean
      }
      setIsPushConfigured(keyData.configured)

      if (!keyData.configured || !keyData.publicKey || !SHOULD_REGISTER_SW) {
        return true
      }

      const registration = await navigator.serviceWorker.ready
      const existing = await registration.pushManager.getSubscription()
      const subscription =
        existing ||
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(keyData.publicKey)
            .buffer as ArrayBuffer,
        }))

      const subJson = subscription.toJSON()
      const saveRes = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endpoint: subJson.endpoint,
          keys: subJson.keys,
        }),
      })

      if (saveRes.ok) {
        setIsPushSubscribed(true)
        return true
      }
      return false
    } catch (error) {
      console.error("[PWA] Enable push failed:", error)
      return false
    } finally {
      setIsPushBusy(false)
    }
  }, [])

  const disablePushNotifications = useCallback(async (): Promise<void> => {
    if (!("serviceWorker" in navigator)) return
    setIsPushBusy(true)
    try {
      const registration = await navigator.serviceWorker.ready
      const sub = await registration.pushManager.getSubscription()
      if (sub) {
        await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        }).catch(() => {})
        await sub.unsubscribe()
      }
      setIsPushSubscribed(false)
    } catch (error) {
      console.error("[PWA] Disable push failed:", error)
    } finally {
      setIsPushBusy(false)
    }
  }, [])

  const sendTestNotification = useCallback(async (): Promise<PushTestOutcome> => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      return "error"
    }
    if (Notification.permission !== "granted") {
      return "denied"
    }

    setIsPushBusy(true)
    try {
      if (isPushSubscribed && isPushConfigured) {
        const res = await fetch("/api/push/test", { method: "POST" })
        if (res.ok) {
          const data = (await res.json()) as { sent?: number; configured?: boolean }
          if (data.sent && data.sent > 0) return "sent"
          if (data.configured === false) return "unconfigured"
        }
      }

      // Local notification fallback via SW registration or Notification constructor
      if ("serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.getRegistration("/")
        if (reg) {
          await reg.showNotification("Dex", {
            body: "Notificación local de proba activa.",
            icon: "/icons/icon-192.png",
            badge: "/icons/icon-maskable-192.png",
            tag: "dex-local-test",
            data: { url: "/settings" },
          })
          return "local"
        }
      }

      new Notification("Dex", {
        body: "Notificación local de proba activa.",
        icon: "/icons/icon-192.png",
      })
      return "local"
    } catch (error) {
      console.error("[PWA] Test notification failed:", error)
      return "error"
    } finally {
      setIsPushBusy(false)
    }
  }, [isPushConfigured, isPushSubscribed])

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
      isPersistentStorage,
      notificationPermission,
      isPushSupported,
      isPushSubscribed,
      isPushConfigured,
      isPushBusy,
      triggerInstall,
      applyUpdate,
      dismissUpdate,
      clearUserCache,
      clearOfflineCache,
      enablePushNotifications,
      disablePushNotifications,
      sendTestNotification,
    }),
    [
      isStandalone,
      isOnline,
      canInstallPrompt,
      isIOSInstallable,
      isInstalling,
      hasUpdate,
      isPersistentStorage,
      notificationPermission,
      isPushSupported,
      isPushSubscribed,
      isPushConfigured,
      isPushBusy,
      triggerInstall,
      applyUpdate,
      dismissUpdate,
      clearUserCache,
      clearOfflineCache,
      enablePushNotifications,
      disablePushNotifications,
      sendTestNotification,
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
