"use server"

import { rateLimitError, requireActionUser } from "@/lib/action-helpers"
import { isPrismaUniqueConstraintError, prisma } from "@/lib/prisma"
import { rateLimit } from "@/lib/rate-limit"
import { revalidateSettingsPaths } from "@/lib/revalidate"
import { MAX_ENTITY_NAME_LENGTH } from "@/lib/validation"

// Default stores/plans are provisioned exclusively by `prisma/seed.ts`
// (run via `npm run db:seed` locally or the dex-init container in Docker).
// Do not seed at request time: writing during GET renders breaks caching
// and races across concurrent requests.

// ==================== Custom Platforms ====================

export async function addCustomPlatform(name: string) {
  const trimmed = typeof name === "string" ? name.trim() : ""
  if (!trimmed) {
    return { success: false, error: "O nome da plataforma é obrigatorio." }
  }
  if (trimmed.length > MAX_ENTITY_NAME_LENGTH) {
    return {
      success: false,
      error: `O nome non pode superar ${MAX_ENTITY_NAME_LENGTH} caracteres.`,
    }
  }

  try {
    const authResult = await requireActionUser()
    if (!authResult.ok) return { success: false, error: authResult.error }

    const existing = await prisma.customPlatform.findFirst({
      where: {
        userId: authResult.user.id,
        name: { equals: trimmed, mode: "insensitive" },
      },
      select: { id: true },
    })

    if (existing) {
      return { success: false, error: "Esta plataforma xa existe." }
    }

    const platform = await prisma.customPlatform.create({
      data: { name: trimmed, userId: authResult.user.id },
    })

    revalidateSettingsPaths()
    return { success: true, data: platform }
  } catch (error) {
    if (isPrismaUniqueConstraintError(error)) {
      return { success: false, error: "Esta plataforma xa existe." }
    }
    console.error("Error adding custom platform:", error)
    return { success: false, error: "Ocorreu un erro ao engadir a plataforma." }
  }
}

export async function deleteCustomPlatform(platformId: string) {
  try {
    const authResult = await requireActionUser()
    if (!authResult.ok) return { success: false, error: authResult.error }

    const deleted = await prisma.customPlatform.deleteMany({
      where: { id: platformId, userId: authResult.user.id },
    })

    if (deleted.count === 0) {
      return { success: false, error: "Plataforma non atopada." }
    }

    revalidateSettingsPaths()
    return { success: true }
  } catch (error) {
    console.error("Error deleting custom platform:", error)
    return { success: false, error: "Erro ao eliminar a plataforma." }
  }
}

// ==================== Stores & Plans (shared factory) ====================

interface NamedEntity {
  id: string
  name: string
  isDefault: boolean
  userId: string | null
  createdAt: Date
  updatedAt: Date
}

interface NamedEntityDelegate {
  findFirst(args: {
    where: Record<string, unknown>
  }): Promise<{ id: string } | null>
  create(args: {
    data: { name: string; isDefault: boolean; userId: string }
  }): Promise<NamedEntity>
  deleteMany(args: {
    where: { id: string; isDefault: boolean; userId: string }
  }): Promise<{ count: number }>
}

interface NamedEntityMessages {
  required: string
  alreadyExists: string
  addError: string
  deleteDefaultError: string
  deleteError: string
  logPrefix: string
}

function createNamedEntityActions(delegate: NamedEntityDelegate, messages: NamedEntityMessages) {
  async function add(name: string) {
    const trimmed = typeof name === "string" ? name.trim() : ""
    if (!trimmed) {
      return { success: false, error: messages.required }
    }
    if (trimmed.length > MAX_ENTITY_NAME_LENGTH) {
      return {
        success: false,
        error: `O nome non pode superar ${MAX_ENTITY_NAME_LENGTH} caracteres.`,
      }
    }

    try {
      const authResult = await requireActionUser()
      if (!authResult.ok) return { success: false, error: authResult.error }

      const existing = await delegate.findFirst({
        where: {
          name: { equals: trimmed, mode: "insensitive" },
          OR: [{ isDefault: true }, { userId: authResult.user.id }],
        },
      })

      if (existing) {
        return { success: false, error: messages.alreadyExists }
      }

      const item = await delegate.create({
        data: {
          name: trimmed,
          isDefault: false,
          userId: authResult.user.id,
        },
      })

      revalidateSettingsPaths()
      return { success: true, data: item }
    } catch (error) {
      if (isPrismaUniqueConstraintError(error)) {
        return { success: false, error: messages.alreadyExists }
      }
      console.error(`${messages.logPrefix} add error:`, error)
      return { success: false, error: messages.addError }
    }
  }

  async function remove(id: string) {
    try {
      const authResult = await requireActionUser()
      if (!authResult.ok) return { success: false, error: authResult.error }

      // Atomically delete only non-default (user-created) entries owned by the user
      const deleted = await delegate.deleteMany({
        where: {
          id,
          isDefault: false,
          userId: authResult.user.id,
        },
      })

      if (deleted.count === 0) {
        return { success: false, error: messages.deleteDefaultError }
      }

      revalidateSettingsPaths()
      return { success: true }
    } catch (error) {
      console.error(`${messages.logPrefix} delete error:`, error)
      return { success: false, error: messages.deleteError }
    }
  }

  return { add, remove }
}

const storeActions = createNamedEntityActions(
  prisma.store as unknown as NamedEntityDelegate,
  {
    required: "O nome da tenda é obrigatorio.",
    alreadyExists: "Esta tenda xa existe.",
    addError: "Ocorreu un erro ao engadir a tenda.",
    deleteDefaultError: "Non se pode eliminar unha tenda predefinida.",
    deleteError: "Erro ao eliminar a tenda.",
    logPrefix: "[stores]",
  }
)

const planActions = createNamedEntityActions(
  prisma.plan as unknown as NamedEntityDelegate,
  {
    required: "O nome do plan é obrigatorio.",
    alreadyExists: "Este plan xa existe.",
    addError: "Ocorreu un erro ao engadir o plan.",
    deleteDefaultError: "Non se pode eliminar un plan predefinido.",
    deleteError: "Erro ao eliminar o plan.",
    logPrefix: "[plans]",
  }
)

export async function addStore(name: string) {
  return storeActions.add(name)
}
export async function deleteStore(storeId: string) {
  return storeActions.remove(storeId)
}

export async function addPlan(name: string) {
  return planActions.add(name)
}
export async function deletePlan(planId: string) {
  return planActions.remove(planId)
}

// ==================== Export Data ====================

export async function exportUserData() {
  try {
    const authResult = await requireActionUser()
    if (!authResult.ok) return { success: false, error: authResult.error }

    const limitResult = await rateLimit(`export:${authResult.user.id}`, 5, 60_000)
    if (!limitResult.allowed) {
      return { success: false, error: rateLimitError(limitResult.retryAfterSeconds).error }
    }

    const data = await prisma.user.findUnique({
      where: { id: authResult.user.id },
      select: {
        username: true,
        email: true,
        createdAt: true,
        customPlatforms: { select: { name: true } },
        stores: { select: { name: true } },
        plans: { select: { name: true } },
        lists: {
          select: {
            title: true,
            items: {
              select: {
                game: { select: { title: true } },
              },
            },
          },
        },
        libraryEntries: {
          select: {
            rating: true,
            publicReview: true,
            createdAt: true,
            game: {
              select: {
                id: true,
                title: true,
                coverUrl: true,
              },
            },
            playthroughs: {
              select: {
                status: true,
                platform: true,
                startDate: true,
                endDate: true,
                rating: true,
                review: true,
                purchasePrice: true,
                purchaseDate: true,
                purchaseStore: { select: { name: true } },
                salePrice: true,
                saleDate: true,
                saleStore: { select: { name: true } },
                includedInPlan: true,
                plan: { select: { name: true } },
                journalEntries: {
                  select: {
                    content: true,
                    imageUrl: true,
                    privacyLevel: true,
                    createdAt: true,
                  },
                },
              },
            },
            gameCanvas: {
              select: {
                content: true,
                images: {
                  select: {
                    url: true,
                    privacy: true,
                    createdAt: true,
                  },
                },
              },
            },
            journalEntry: {
              select: {
                content: true,
                createdAt: true,
                images: {
                  select: {
                    localUrl: true,
                    privacyLevel: true,
                    createdAt: true,
                  },
                },
              },
            },
          },
        },
      },
    })
    return { success: true, data }
  } catch (error) {
    console.error("Error exporting user data:", error)
    return { success: false, error: "Erro ao exportar datos." }
  }
}
