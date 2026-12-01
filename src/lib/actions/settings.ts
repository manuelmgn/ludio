"use server"

import { prisma } from "@/lib/prisma"
import { getAuthenticatedUser } from "@/lib/auth-user"
import { sortByNameAlphabetically } from "@/lib/game-utils"
import { revalidatePath } from "next/cache"

// Default stores/plans are provisioned exclusively by `prisma/seed.ts`
// (run via `npm run db:seed` locally or the flux-init container in Docker).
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
  if (!name || name.trim().length === 0) {
    return { success: false, error: "O nome da plataforma é obrigatorio." }
  }

  try {
    const user = await getAuthenticatedUser()
    if (!user) return { success: false, error: "Debes iniciar sesión." }

    // Comprobar si ya existe una plataforma con ese nombre para este usuario
    const existing = await prisma.customPlatform.findFirst({
      where: {
        userId: user.id,
        name: {
          equals: name.trim(),
          mode: "insensitive"
        }
      }
    })

    if (existing) {
      return { success: false, error: "Esta plataforma xa existe." }
    }

    const platform = await prisma.customPlatform.create({
      data: {
        name: name.trim(),
        userId: user.id
      }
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
    await prisma.customPlatform.deleteMany({
      where: {
        id: platformId,
        userId: user.id
      }
    })

    revalidatePath("/settings")
    revalidatePath("/library")
    return { success: true }
  } catch (error) {
    console.error("Error deleting custom platform:", error)
    return { success: false, error: "Erro ao eliminar a plataforma." }
  }
}

// ==================== Stores (Tiendas) ====================

export async function getStores() {
  try {
    const user = await getAuthenticatedUser()
    if (!user) return { success: false, data: [] }

    const stores = await prisma.store.findMany({
      where: {
        OR: [
          { isDefault: true },
          { userId: user.id },
        ]
      },
      orderBy: { name: "asc" }
    })
    return { success: true, data: sortByNameAlphabetically(stores) }
  } catch (error) {
    console.error("Error fetching stores:", error)
    return { success: false, data: [] }
  }
}

export async function addStore(name: string) {
  if (!name || name.trim().length === 0) {
    return { success: false, error: "O nome da tenda é obrigatorio." }
  }

  try {
    const user = await getAuthenticatedUser()
    if (!user) return { success: false, error: "Debes iniciar sesión." }

    // Check if store already exists (default or user-created)
    const existing = await prisma.store.findFirst({
      where: {
        name: {
          equals: name.trim(),
          mode: "insensitive"
        },
        OR: [
          { isDefault: true },
          { userId: user.id },
        ]
      }
    })

    if (existing) {
      return { success: false, error: "Esta tenda xa existe." }
    }

    const store = await prisma.store.create({
      data: {
        name: name.trim(),
        isDefault: false,
        userId: user.id,
      }
    })

    revalidatePath("/settings")
    return { success: true, data: store }
  } catch (error) {
    console.error("Error adding store:", error)
    return { success: false, error: "Ocorreu un erro ao engadir a tenda." }
  }
}

export async function deleteStore(storeId: string) {
  try {
    const user = await getAuthenticatedUser()
    if (!user) return { success: false, error: "Debes iniciar sesión." }

    // Only allow deleting non-default (user-created) stores
    const store = await prisma.store.findFirst({
      where: {
        id: storeId,
        isDefault: false,
        userId: user.id,
      }
    })

    if (!store) {
      return { success: false, error: "Non se pode eliminar unha tenda predefinida." }
    }

    await prisma.store.delete({
      where: { id: storeId }
    })

    revalidatePath("/settings")
    return { success: true }
  } catch (error) {
    console.error("Error deleting store:", error)
    return { success: false, error: "Erro ao eliminar a tenda." }
  }
}

// ==================== Plans (Planes de Subscrición) ====================

export async function getPlans() {
  try {
    const user = await getAuthenticatedUser()
    if (!user) return { success: false, data: [] }

    const plans = await prisma.plan.findMany({
      where: {
        OR: [
          { isDefault: true },
          { userId: user.id },
        ],
      },
      orderBy: { name: "asc" },
    })
    return { success: true, data: sortByNameAlphabetically(plans) }
  } catch (error) {
    console.error("Error fetching plans:", error)
    return { success: false, data: [] }
  }
}

export async function addPlan(name: string) {
  if (!name || name.trim().length === 0) {
    return { success: false, error: "O nome do plan é obrigatorio." }
  }

  try {
    const user = await getAuthenticatedUser()
    if (!user) return { success: false, error: "Debes iniciar sesión." }

    const existing = await prisma.plan.findFirst({
      where: {
        name: {
          equals: name.trim(),
          mode: "insensitive",
        },
        OR: [
          { isDefault: true },
          { userId: user.id },
        ],
      },
    })

    if (existing) {
      return { success: false, error: "Este plan xa existe." }
    }

    const plan = await prisma.plan.create({
      data: {
        name: name.trim(),
        isDefault: false,
        userId: user.id,
      },
    })

    revalidatePath("/settings")
    return { success: true, data: plan }
  } catch (error) {
    console.error("Error adding plan:", error)
    return { success: false, error: "Ocorreu un erro ao engadir o plan." }
  }
}

export async function deletePlan(planId: string) {
  try {
    const user = await getAuthenticatedUser()
    if (!user) return { success: false, error: "Debes iniciar sesión." }

    const plan = await prisma.plan.findFirst({
      where: {
        id: planId,
        isDefault: false,
        userId: user.id,
      },
    })

    if (!plan) {
      return { success: false, error: "Non se pode eliminar un plan predefinido." }
    }

    await prisma.plan.delete({
      where: { id: planId },
    })

    revalidatePath("/settings")
    return { success: true }
  } catch (error) {
    console.error("Error deleting plan:", error)
    return { success: false, error: "Erro ao eliminar o plan." }
  }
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
