import { requireAuthenticatedUser } from "@/lib/auth-user"
import { getUserCatalogOptions, getUserCompanions } from "@/lib/queries/user-catalog"
import { ImportLimboClient } from "./ImportLimboClient"

export const dynamic = "force-dynamic"

export default async function ImportMarkdownPage() {
  const user = await requireAuthenticatedUser()
  const [catalog, companionSuggestions] = await Promise.all([
    getUserCatalogOptions(user.id),
    getUserCompanions(user.id),
  ])

  return (
    <ImportLimboClient
      customPlatforms={catalog.customPlatformNames}
      stores={catalog.stores.map((s) => s.name)}
      plans={catalog.plans.map((p) => p.name)}
      companionSuggestions={companionSuggestions}
    />
  )
}
