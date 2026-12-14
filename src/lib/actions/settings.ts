"use server"

import { prisma } from "@/lib/prisma"
import { getAuthenticatedUser } from "@/lib/auth-user"
import { sortByNameAlphabetically } from "@/lib/game-utils"
import { MAX_ENTITY_NAME_LENGTH } from "@/lib/validation"
import { revalidatePath } from "next/cache"

// Default stores/plans are provisioned exclusively by `prisma/seed.ts`
// (run via `npm run db:seed` locally or the dex-init container in Docker).
// Do not seed at request time: writing during GET renders breaks caching
// and races across concurrent requests.

// ==================== Custom Platforms ====================

export async function getCustomPlatforms() {
  try {
    const user = await getAuthenticatedUser()
    if (!user) return { success: false, data: [] }
    const platforms = await prisma.customPlatform.findMany({
      where: { userId: user.id },
      orderBy: { name: "asc" },
    })
    return { success: true, data: sortByNameAlphabetically(platforms) }
  } catch (error) {
    console.error("Error fetching custom platforms:", error)
    return { success: false, data: [] }
  }
}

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
    const user = await getAuthenticatedUser()
    if (!user) return { success: false, error: "Debes iniciar sesión." }

    // Check if a platform with the same name already exists for this user
    const existing = await prisma.customPlatform.findFirst({
      where: {
        userId: user.id,
        name: {
          equals: trimmed,
          mode: "insensitive",
        },
      },
      select: { id: true },
    })

    if (existing) {
      return { success: false, error: "Esta plataforma xa existe." }
    }

    const platform = await prisma.customPlatform.create({
      data: {
        name: trimmed,
        userId: user.id,
      },
    })

    revalidatePath("/settings")
    revalidatePath("/library")

    return { success: true, data: platform }
  } catch (error) {
    console.error("Error adding custom platform:", error)
    return { success: false, error: "Ocorreu un erro ao engadir a plataforma." }
  }
}

export async function deleteCustomPlatform(platformId: string) {
  try {
    const user = await getAuthenticatedUser()
    if (!user) return { success: false, error: "Debes iniciar sesión." }
    const deleted = await prisma.customPlatform.deleteMany({
      where: {
        id: platformId,
        userId: user.id,
      },
    })

    if (deleted.count === 0) {
      return { success: false, error: "Plataforma non atopada." }
    }

    revalidatePath("/settings")
    revalidatePath("/library")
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
  findMany(args: {
    where: { OR: [{ isDefault: boolean }, { userId: string }] }
    orderBy: { name: "asc" }
  }): Promise<NamedEntity[]>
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
  fetchError: string
  deleteDefaultError: string
  deleteError: string
  logPrefix: string
}

function createNamedEntityActions(delegate: NamedEntityDelegate, messages: NamedEntityMessages) {
  async function getAll() {
    try {
      const user = await getAuthenticatedUser()
      if (!user) return { success: false, data: [] }

      const items = await delegate.findMany({
        where: {
          OR: [{ isDefault: true }, { userId: user.id }],
        },
        orderBy: { name: "asc" },
      })
      return { success: true, data: sortByNameAlphabetically(items) }
    } catch (error) {
      console.error(`${messages.logPrefix} fetch error:`, error)
      return { success: false, data: [] }
    }
  }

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
      const user = await getAuthenticatedUser()
      if (!user) return { success: false, error: "Debes iniciar sesión." }

      const existing = await delegate.findFirst({
        where: {
          name: { equals: trimmed, mode: "insensitive" },
          OR: [{ isDefault: true }, { userId: user.id }],
        },
      })

      if (existing) {
        return { success: false, error: messages.alreadyExists }
      }

      const item = await delegate.create({
        data: {
          name: trimmed,
          isDefault: false,
          userId: user.id,
        },
      })

      revalidatePath("/settings")
      revalidatePath("/library")
      return { success: true, data: item }
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        (error as { code?: string }).code === "P2002"
      ) {
        return { success: false, error: messages.alreadyExists }
      }
      console.error(`${messages.logPrefix} add error:`, error)
      return { success: false, error: messages.addError }
    }
  }

  async function remove(id: string) {
    try {
      const user = await getAuthenticatedUser()
      if (!user) return { success: false, error: "Debes iniciar sesión." }

      // Atomically delete only non-default (user-created) entries owned by the user
      const deleted = await delegate.deleteMany({
        where: {
          id,
          isDefault: false,
          userId: user.id,
        },
      })

      if (deleted.count === 0) {
        return { success: false, error: messages.deleteDefaultError }
      }

      revalidatePath("/settings")
      revalidatePath("/library")
      return { success: true }
    } catch (error) {
      console.error(`${messages.logPrefix} delete error:`, error)
      return { success: false, error: messages.deleteError }
    }
  }

  return { getAll, add, remove }
}

const storeActions = createNamedEntityActions(
  prisma.store as unknown as NamedEntityDelegate,
  {
    required: "O nome da tenda é obrigatorio.",
    alreadyExists: "Esta tenda xa existe.",
    addError: "Ocorreu un erro ao engadir a tenda.",
    fetchError: "Error fetching stores",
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
    fetchError: "Error fetching plans",
    deleteDefaultError: "Non se pode eliminar un plan predefinido.",
    deleteError: "Erro ao eliminar o plan.",
    logPrefix: "[plans]",
  }
)

export async function getStores() {
  return storeActions.getAll()
}
export async function addStore(name: string) {
  return storeActions.add(name)
}
export async function deleteStore(storeId: string) {
  return storeActions.remove(storeId)
}

export async function getPlans() {
  return planActions.getAll()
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
    const user = await getAuthenticatedUser()
    if (!user) return { success: false, error: "Debes iniciar sesión." }
    const data = await prisma.user.findUnique({
      where: { id: user.id },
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
