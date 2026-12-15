import { requireAuthenticatedUser } from "@/lib/auth-user"
import { getUserCatalogOptions } from "@/lib/queries/user-catalog"
import { SettingsClient } from "./SettingsClient"

export const dynamic = "force-dynamic"

export default async function SettingsPage() {
  const user = await requireAuthenticatedUser()
  const { customPlatforms, stores, plans } = await getUserCatalogOptions(user.id)

  return (
    <SettingsClient
      initialProfile={{
        username: user.username,
        displayName: user.displayName ?? "",
        email: user.email,
        avatarUrl: user.avatarUrl ?? null,
      }}
      initialPlatforms={customPlatforms}
      initialStores={stores}
      initialPlans={plans}
    />
  )
}
