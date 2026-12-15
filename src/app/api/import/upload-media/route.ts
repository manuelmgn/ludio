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
    if (error instanceof Error && (error.message === "aborted" || (error as NodeJS.ErrnoException).code === "ECONNRESET")) {
      return NextResponse.json({ error: "Subida cancelada." }, { status: 499 })
    }
    console.error("[import-upload-media] Error:", error)
    const msg = error instanceof Error ? error.message : ""
    if (/exceeds the/i.test(msg)) {
      return NextResponse.json(
        { error: "O arquivo supera o límite permitido (5 MB imaxes / 100 MB vídeos)." },
        { status: 413 }
      )
    }
    if (/unsupported or invalid/i.test(msg)) {
      return NextResponse.json({ error: "Formato multimedia non admitido." }, { status: 400 })
    }
    return NextResponse.json({ error: "Erro ao subir o arquivo multimedia." }, { status: 400 })
  }
}
