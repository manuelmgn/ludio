import { NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth-user"
import { rateLimit } from "@/lib/rate-limit"
import { sendPushToUser } from "@/lib/push"

export async function POST() {
  const user = await getAuthenticatedUser()
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const limit = await rateLimit(`push-test:${user.id}`, 10, 60_000)
  if (!limit.allowed) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 })
  }

  const result = await sendPushToUser(user.id, {
    title: "Dex",
    body: "As notificacións push están activas neste dispositivo.",
    url: "/settings",
    tag: "dex-test-push",
  })

  return NextResponse.json(result)
}
