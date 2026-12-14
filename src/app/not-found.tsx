import Link from "next/link"
import { Home, Library } from "lucide-react"
import { GlassPanel } from "@/components/ui/GlassPanel"
import { buttonVariants } from "@/components/ui/Button"
import { getServerI18n } from "@/lib/i18n-server"

export default async function NotFound() {
  const { t } = await getServerI18n()

  return (
    <div className="flex flex-1 flex-col items-center justify-center p-4">
      <GlassPanel variant="elevated" className="max-w-md w-full p-8 flex flex-col items-center text-center gap-4">
        <span className="font-pixel text-8xl leading-none bg-gradient-to-b from-purple-300 to-purple-600 bg-clip-text text-transparent drop-shadow-[0_0_24px_rgba(168,85,247,0.55)]">
          404
        </span>
        <h1 className="text-xl font-display font-bold text-white tracking-tight">
          {t("not_found_title")}
        </h1>
        <p className="text-sm font-sans text-zinc-400 leading-relaxed">
          {t("not_found_description")}
        </p>
        <div className="flex items-center gap-3 mt-3">
          <Link
            href="/"
            className={buttonVariants({ variant: "primary", size: "md" })}
          >
            <Home className="w-4 h-4" aria-hidden="true" />
            <span>{t("home")}</span>
          </Link>
          <Link
            href="/library"
            className={buttonVariants({ variant: "glass", size: "md" })}
          >
            <Library className="w-4 h-4" aria-hidden="true" />
            <span>{t("library")}</span>
          </Link>
        </div>
      </GlassPanel>
    </div>
  )
}
