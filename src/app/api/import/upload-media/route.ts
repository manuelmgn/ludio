import { NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth-user"
import { rateLimit } from "@/lib/rate-limit"
import { uploadImportMedia } from "@/lib/storage"

export async function POST(request: Request) {
  const user = await getAuthenticatedUser()
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const limit = await rateLimit(`import-upload:${user.id}`, 300, 60_000)
  if (!limit.allowed) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 })
  }

  try {
    const formData = await request.formData()
    const file = formData.get("file")
    if (!file || typeof file === "string" || file.size === 0) {
      return NextResponse.json({ error: "Non se atopou ningún arquivo." }, { status: 400 })
    }

    const url = await uploadImportMedia(file)
    return NextResponse.json({ url })
  } catch (error) {
    console.error("[import-upload-media] Error:", error)
    return NextResponse.json({ error: "Erro ao subir o arquivo multimedia." }, { status: 400 })
  }
}
