const CACHE_VERSION = "dex-v3"
const STATIC_CACHE = `${CACHE_VERSION}-static`
const IMAGE_CACHE = `${CACHE_VERSION}-images`
const USER_UPLOAD_CACHE = `${CACHE_VERSION}-uploads`
const PAGE_CACHE = `${CACHE_VERSION}-pages`

const MAX_IMAGE_ENTRIES = 100
const MAX_UPLOAD_ENTRIES = 50
const MAX_PAGE_ENTRIES = 15
const PAGE_NETWORK_TIMEOUT_MS = 4500

const PRECACHE_URLS = [
  "/offline",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-192.png",
  "/icons/icon-maskable-512.png",
  "/apple-icon.png",
  "/icon.svg",
]

const NON_CACHEABLE_PAGE_PREFIXES = ["/login", "/register", "/offline", "/pwa/"]

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) =>
        Promise.allSettled(
          PRECACHE_URLS.map((url) =>
            cache.add(new Request(url, { cache: "reload" }))
          )
        )
      )
  )
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    Promise.all([
      caches
        .keys()
        .then((keys) =>
          Promise.all(
            keys
              .filter((key) => !key.startsWith(`${CACHE_VERSION}-`))
              .map((key) => caches.delete(key))
          )
        ),
      "navigationPreload" in self.registration
        ? self.registration.navigationPreload.enable().catch(() => {})
        : Promise.resolve(),
    ]).then(() => self.clients.claim())
  )
})

self.addEventListener("message", (event) => {
  const type = event.data?.type
  if (type === "SKIP_WAITING") {
    self.skipWaiting()
    return
  }
  if (type === "CLEAR_USER_CACHE") {
    event.waitUntil(
      Promise.all([
        caches.delete(USER_UPLOAD_CACHE),
        caches.delete(PAGE_CACHE),
      ])
    )
    return
  }
  if (type === "CLEAR_OFFLINE_CACHE") {
    event.waitUntil(
      Promise.all([
        caches.delete(IMAGE_CACHE),
        caches.delete(USER_UPLOAD_CACHE),
        caches.delete(PAGE_CACHE),
      ])
    )
    return
  }
  if (type === "WARM_ROUTES" && Array.isArray(event.data?.urls)) {
    event.waitUntil(warmRoutes(event.data.urls))
  }
})

async function warmRoutes(urls) {
  const pageCache = await caches.open(PAGE_CACHE)
  await Promise.allSettled(
    urls.slice(0, 6).map(async (rawUrl) => {
      if (typeof rawUrl !== "string" || !rawUrl.startsWith("/")) return
      const url = new URL(rawUrl, self.location.origin)
      if (
        NON_CACHEABLE_PAGE_PREFIXES.some((prefix) =>
          url.pathname.startsWith(prefix)
        )
      ) {
        return
      }
      const existing = await pageCache.match(url.href)
      if (existing) return
      const response = await fetch(url.href, {
        credentials: "same-origin",
        headers: { Accept: "text/html" },
      })
      if (isCacheableHtmlPage(url, response)) {
        await pageCache.put(url.href, response)
      }
    })
  )
  await trimCache(PAGE_CACHE, MAX_PAGE_ENTRIES)
}

async function trimCache(cacheName, maxItems) {
  const cache = await caches.open(cacheName)
  const keys = await cache.keys()
  if (keys.length <= maxItems) return
  const excess = keys.length - maxItems
  for (let i = 0; i < excess; i += 1) {
    await cache.delete(keys[i])
  }
}

async function fetchWithTimeout(request, timeoutMs) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(request, { signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

function isCacheableHtmlPage(url, response) {
  if (!response.ok || response.redirected || response.status !== 200) {
    return false
  }
  const contentType = response.headers.get("content-type") || ""
  if (!contentType.includes("text/html")) return false
  return !NON_CACHEABLE_PAGE_PREFIXES.some((prefix) =>
    url.pathname.startsWith(prefix)
  )
}

function buildInlineOfflineResponse() {
  return new Response(
    `<!doctype html>
<html lang="gl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover" />
  <meta name="theme-color" content="#0b0b0e" />
  <title>Dex — Sen conexión</title>
  <style>
    body{margin:0;min-height:100dvh;display:flex;align-items:center;justify-content:center;padding:24px;background:#0b0b0e;color:#f4f4f7;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
    .card{max-width:400px;width:100%;padding:32px 24px;border-radius:24px;background:#141417;border:1px solid rgba(255,255,255,.1);text-align:center}
    .badge{width:52px;height:52px;margin:0 auto 16px;border-radius:16px;background:rgba(94,92,230,.2);border:1px solid rgba(94,92,230,.38);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:22px;color:#8e8cff}
    h1{margin:0 0 8px;font-size:20px}
    p{margin:0 0 20px;font-size:14px;line-height:1.5;color:rgba(235,235,245,.65)}
    button{width:100%;padding:12px 16px;border:0;border-radius:12px;background:#5e5ce6;color:#fff;font-weight:600;font-size:14px;cursor:pointer}
  </style>
</head>
<body>
  <div class="card">
    <div class="badge">D</div>
    <h1>Sen conexión a internet</h1>
    <p>Non puidemos conectar con Dex neste momento. Comproba a túa cobertura ou Wi-Fi e téntao de novo.</p>
    <button type="button" onclick="window.location.reload()">Tentar de novo</button>
  </div>
</body>
</html>`,
    { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } }
  )
}

async function handleNavigationRequest(event, request, url) {
  try {
    const preloadResponse = await event.preloadResponse
    if (preloadResponse) {
      if (isCacheableHtmlPage(url, preloadResponse)) {
        const clone = preloadResponse.clone()
        event.waitUntil(
          caches
            .open(PAGE_CACHE)
            .then((cache) => cache.put(request, clone))
            .then(() => trimCache(PAGE_CACHE, MAX_PAGE_ENTRIES))
        )
      }
      return preloadResponse
    }

    const response = await fetchWithTimeout(request, PAGE_NETWORK_TIMEOUT_MS)
    if (isCacheableHtmlPage(url, response)) {
      const clone = response.clone()
      event.waitUntil(
        caches
          .open(PAGE_CACHE)
          .then((cache) => cache.put(request, clone))
          .then(() => trimCache(PAGE_CACHE, MAX_PAGE_ENTRIES))
      )
    }
    return response
  } catch {
    if (
      !NON_CACHEABLE_PAGE_PREFIXES.some((prefix) =>
        url.pathname.startsWith(prefix)
      )
    ) {
      const pageCache = await caches.open(PAGE_CACHE)
      const cachedPage = await pageCache.match(request)
      if (cachedPage) return cachedPage
    }

    const staticCache = await caches.open(STATIC_CACHE)
    const cachedOffline = await staticCache.match("/offline")
    if (cachedOffline) return cachedOffline

    return buildInlineOfflineResponse()
  }
}

function staleWhileRevalidate(event, cacheName, request, maxEntries) {
  return caches.open(cacheName).then(async (cache) => {
    const cached = await cache.match(request)
    const networkPromise = fetch(request)
      .then((response) => {
        if (
          (response.ok && response.status !== 206 && !response.redirected) ||
          response.type === "opaque"
        ) {
          event.waitUntil(
            cache
              .put(request, response.clone())
              .then(() =>
                maxEntries ? trimCache(cacheName, maxEntries) : undefined
              )
          )
        }
        return response
      })
      .catch(() => cached || Response.error())
    return cached || networkPromise
  })
}

self.addEventListener("fetch", (event) => {
  const { request } = event

  // Never intercept non-GET requests (Server Actions, POST auth, uploads)
  if (request.method !== "GET") return

  const url = new URL(request.url)

  // Ignore unsupported schemes (chrome-extension, etc.)
  if (url.protocol !== "http:" && url.protocol !== "https:") return

  // Never cache NextAuth endpoints or dynamic API routes
  if (url.origin === self.location.origin && url.pathname.startsWith("/api/")) {
    return
  }

  // Never intercept Next.js RSC data/action requests
  if (
    request.headers.get("RSC") === "1" ||
    request.headers.get("Next-Action") !== null ||
    url.searchParams.has("_rsc")
  ) {
    return
  }

  // 1. HTML document navigations: Navigation Preload / Network-First with timeout, recent page cache, and /offline fallback
  if (request.mode === "navigate") {
    event.respondWith(handleNavigationRequest(event, request, url))
    return
  }

  // 2. Immutable Next.js static bundles, icons, and PWA assets: Cache-First
  if (
    url.origin === self.location.origin &&
    (url.pathname.startsWith("/_next/static/") ||
      url.pathname.startsWith("/icons/") ||
      url.pathname.startsWith("/pwa/") ||
      url.pathname === "/apple-icon.png" ||
      url.pathname === "/icon.svg" ||
      url.pathname === "/favicon.ico")
  ) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const cached = await cache.match(request)
        if (cached) return cached
        try {
          const response = await fetch(request)
          if (response.ok && !response.redirected) {
            event.waitUntil(cache.put(request, response.clone()))
          }
          return response
        } catch {
          return Response.error()
        }
      })
    )
    return
  }

  // 3. Private user uploads: Stale-While-Revalidate in isolated user cache (purged on logout).
  // Bypass video/audio and Range requests so media streaming and seeking work reliably.
  if (
    url.origin === self.location.origin &&
    url.pathname.startsWith("/uploads/")
  ) {
    if (
      request.headers.has("range") ||
      request.destination === "video" ||
      request.destination === "audio"
    ) {
      return
    }
    event.respondWith(
      staleWhileRevalidate(event, USER_UPLOAD_CACHE, request, MAX_UPLOAD_ENTRIES)
    )
    return
  }

  // 4. Game covers & Next.js image optimizer: Stale-While-Revalidate with bounded cache
  const isImageAsset =
    request.destination === "image" ||
    url.hostname === "images.igdb.com" ||
    (url.origin === self.location.origin &&
      url.pathname.startsWith("/_next/image"))

  if (isImageAsset) {
    event.respondWith(
      staleWhileRevalidate(event, IMAGE_CACHE, request, MAX_IMAGE_ENTRIES)
    )
  }
})

self.addEventListener("push", (event) => {
  let payload = {
    title: "Dex",
    body: "Tes unha nova notificación.",
    url: "/",
    tag: "dex-notification",
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-maskable-192.png",
  }

  if (event.data) {
    try {
      const parsed = event.data.json()
      payload = { ...payload, ...parsed }
    } catch {
      const text = event.data.text()
      if (text) payload.body = text
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: payload.icon,
      badge: payload.badge,
      tag: payload.tag,
      data: { url: payload.url || "/" },
    })
  )
})

self.addEventListener("notificationclick", (event) => {
  event.notification.close()
  const targetUrl = new URL(
    event.notification.data?.url || "/",
    self.location.origin
  ).href

  event.waitUntil(
    clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((windowClients) => {
        for (const client of windowClients) {
          if (client.url.startsWith(self.location.origin) && "focus" in client) {
            return client.focus().then(() =>
              "navigate" in client ? client.navigate(targetUrl) : client
            )
          }
        }
        return clients.openWindow(targetUrl)
      })
  )
})
