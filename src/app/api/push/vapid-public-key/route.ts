import { NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth-user"
import { getVapidPublicKey, isWebPushConfigured } from "@/lib/push"

export async function GET() {
  const user = await getAuthenticatedUser()
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  return NextResponse.json({
    publicKey: getVapidPublicKey(),
    configured: isWebPushConfigured(),
  })
}
