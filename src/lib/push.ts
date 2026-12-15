import { sendNotification, setVapidDetails } from "web-push"
import { prisma } from "@/lib/prisma"

export interface PushNotificationPayload {
  title: string
  body: string
  url?: string
  tag?: string
  icon?: string
  badge?: string
}

export function getVapidPublicKey(): string | null {
  const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim()
  return key || null
}

export function isWebPushConfigured(): boolean {
  return Boolean(
    getVapidPublicKey() &&
      process.env.VAPID_PRIVATE_KEY?.trim() &&
      process.env.VAPID_SUBJECT?.trim()
  )
}

function configureWebPush(): boolean {
  const publicKey = getVapidPublicKey()
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim()
  const subject = process.env.VAPID_SUBJECT?.trim() || "mailto:admin@dex.app"

  if (!publicKey || !privateKey) return false

  setVapidDetails(subject, publicKey, privateKey)
  return true
}

/**
 * Validates that a push endpoint is a valid HTTPS URL (or localhost for local dev testing).
 */
export function isValidPushEndpoint(endpoint: string): boolean {
  try {
    const parsed = new URL(endpoint)
    if (parsed.protocol === "https:") return true
    if (parsed.protocol === "http:" && parsed.hostname === "localhost") return true
    return false
  } catch {
    return false
  }
}

/**
 * Sends a Web Push notification to all active subscriptions for a user.
 * Automatically removes expired (404/410) subscriptions.
 */
export async function sendPushToUser(
  userId: string,
  payload: PushNotificationPayload
): Promise<{ sent: number; failed: number; configured: boolean }> {
  if (!configureWebPush()) {
    return { sent: 0, failed: 0, configured: false }
  }

  const subscriptions = await prisma.pushSubscription.findMany({
    where: { userId },
    select: {
      id: true,
      endpoint: true,
      p256dh: true,
      auth: true,
    },
  })

  if (subscriptions.length === 0) {
    return { sent: 0, failed: 0, configured: true }
  }

  const body = JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: payload.url || "/",
    tag: payload.tag || "dex-notification",
    icon: payload.icon || "/icons/icon-192.png",
    badge: payload.badge || "/icons/icon-maskable-192.png",
  })

  let sent = 0
  let failed = 0
  const expiredIds: string[] = []

  await Promise.all(
    subscriptions.map(async (sub) => {
      try {
        await sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          body
        )
        sent += 1
      } catch (error) {
        failed += 1
        const statusCode =
          typeof error === "object" && error !== null && "statusCode" in error
            ? (error as { statusCode?: number }).statusCode
            : undefined
        if (statusCode === 404 || statusCode === 410) {
          expiredIds.push(sub.id)
        }
      }
    })
  )

  if (expiredIds.length > 0) {
    await prisma.pushSubscription.deleteMany({
      where: { id: { in: expiredIds } },
    })
  }

  return { sent, failed, configured: true }
}
