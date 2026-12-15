import { NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth-user"
import { prisma } from "@/lib/prisma"
import { isValidPushEndpoint } from "@/lib/push"
import { rateLimit } from "@/lib/rate-limit"

export async function POST(request: NextRequest) {
  const user = await getAuthenticatedUser()
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const limit = await rateLimit(`push-sub:${user.id}`, 20, 60_000)
  if (!limit.allowed) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 })
  }

  const endpoint =
    typeof (body as { endpoint?: unknown })?.endpoint === "string"
      ? (body as { endpoint: string }).endpoint.trim()
      : ""
  const keys = (body as { keys?: { p256dh?: unknown; auth?: unknown } })?.keys
  const p256dh = typeof keys?.p256dh === "string" ? keys.p256dh.trim() : ""
  const auth = typeof keys?.auth === "string" ? keys.auth.trim() : ""

  if (!endpoint || !isValidPushEndpoint(endpoint) || !p256dh || !auth) {
    return NextResponse.json({ error: "Invalid push subscription" }, { status: 400 })
  }

  const userAgent = request.headers.get("user-agent")?.slice(0, 255) ?? null

  await prisma.pushSubscription.upsert({
    where: { endpoint },
    create: {
      userId: user.id,
      endpoint,
      p256dh,
      auth,
      userAgent,
    },
    update: {
      userId: user.id,
      p256dh,
      auth,
      userAgent,
    },
  })

  return NextResponse.json({ subscribed: true })
}

export async function DELETE(request: NextRequest) {
  const user = await getAuthenticatedUser()
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 })
  }

  const endpoint =
    typeof (body as { endpoint?: unknown })?.endpoint === "string"
      ? (body as { endpoint: string }).endpoint.trim()
      : ""

  if (!endpoint) {
    return NextResponse.json({ error: "Endpoint required" }, { status: 400 })
  }

  await prisma.pushSubscription.deleteMany({
    where: {
      userId: user.id,
      endpoint,
    },
  })

  return NextResponse.json({ subscribed: false })
}
