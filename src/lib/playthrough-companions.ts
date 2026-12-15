import type { Prisma } from "@generated/prisma/client"
import { prisma } from "@/lib/prisma"
import { normalizeCompanionNames } from "@/lib/validation"

type CompanionClient = Pick<Prisma.TransactionClient, "companion">

export async function resolveCompanionIds(
  userId: string,
  value: string | string[] | null | undefined,
  client: CompanionClient = prisma
): Promise<string[]> {
  const names = normalizeCompanionNames(value)
  return Promise.all(
    names.map(async (name) => {
      const normalizedName = name.toLowerCase()
      const companion = await client.companion.upsert({
        where: { userId_normalizedName: { userId, normalizedName } },
        create: { userId, name, normalizedName },
        update: {},
        select: { id: true },
      })
      return companion.id
    })
  )
}

export function companionConnections(companionIds: string[]) {
  return companionIds.map((companionId) => ({
    companion: { connect: { id: companionId } },
  }))
}
