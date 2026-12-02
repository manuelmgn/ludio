import { prisma } from "@/lib/prisma"
import { requireAuthenticatedUser } from "@/lib/auth-user"
import { sortByNameAlphabetically } from "@/lib/game-utils"
import { SettingsClient } from "./SettingsClient"

export const dynamic = "force-dynamic"

export default async function SettingsPage() {
  const user = await requireAuthenticatedUser()

  const [platforms, stores, plans] = await Promise.all([
    prisma.customPlatform.findMany({
      where: { userId: user.id },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.store.findMany({
      where: {
        OR: [{ isDefault: true }, { userId: user.id }],
      },
      select: { id: true, name: true, isDefault: true },
      orderBy: { name: "asc" },
    }),
    prisma.plan.findMany({
      where: {
        OR: [{ isDefault: true }, { userId: user.id }],
      },
      select: { id: true, name: true, isDefault: true },
      orderBy: { name: "asc" },
    }),
  ])

  return (
    <SettingsClient
      initialAccount={{ username: user.username, email: user.email }}
      initialPlatforms={sortByNameAlphabetically(platforms)}
      initialStores={sortByNameAlphabetically(stores)}
      initialPlans={sortByNameAlphabetically(plans)}
    />
  )
}
