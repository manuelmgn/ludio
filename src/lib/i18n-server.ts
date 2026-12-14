import { cookies } from "next/headers"
import gl from "@/dictionaries/gl.json"
import pt from "@/dictionaries/pt.json"

export type ServerLanguage = "gl" | "pt"
export type ServerDictionary = Record<string, string>

const dictionaries: Record<ServerLanguage, ServerDictionary> = { gl, pt }

export async function getServerLanguage(): Promise<ServerLanguage> {
  try {
    const cookieStore = await cookies()
    const raw = cookieStore.get("dex_lang")?.value
    return raw === "pt" ? "pt" : "gl"
  } catch {
    return "gl"
  }
}

export async function getServerI18n(): Promise<{
  language: ServerLanguage
  locale: string
  t: (key: string) => string
}> {
  const language = await getServerLanguage()
  const dict = dictionaries[language]
  const locale = language === "pt" ? "pt-PT" : "gl-ES"
  return {
    language,
    locale,
    t: (key: string) => dict[key] ?? key,
  }
}
