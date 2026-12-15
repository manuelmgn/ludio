import { requireAuthenticatedUser } from "@/lib/auth-user"
import { getUserCatalogOptions } from "@/lib/queries/user-catalog"
import { ImportLimboClient } from "./ImportLimboClient"

export const dynamic = "force-dynamic"

export default async function ImportMarkdownPage() {
  const user = await requireAuthenticatedUser()
  const catalog = await getUserCatalogOptions(user.id)

  return (
    <ImportLimboClient
      customPlatforms={catalog.customPlatformNames}
      stores={catalog.stores.map((s) => s.name)}
      plans={catalog.plans.map((p) => p.name)}
    />
  )
}
