"use server"

import { rateLimitError, requireActionUser } from "@/lib/action-helpers"
import { companionConnections, resolveCompanionIds } from "@/lib/playthrough-companions"
import { isPrismaUniqueConstraintError, prisma } from "@/lib/prisma"
import { rateLimit } from "@/lib/rate-limit"
import { revalidateSettingsPaths } from "@/lib/revalidate"
import { revalidatePath } from "next/cache"
import {
  isOwnershipStatus,
  isPlaythroughStatus,
  MAX_ENTITY_NAME_LENGTH,
  normalizeExtraExpenses,
  normalizeOtherAcquisition,
  normalizePartialDateString,
  normalizePrice,
  normalizeRating,
  normalizeSharePercent,
  normalizeTextInput,
} from "@/lib/validation"
import { Prisma } from "@generated/prisma/client"
import type { PlaythroughStatus } from "@generated/prisma/enums"
import {
  DEFAULT_LIBRARY_VIEW,
  areLibraryViewsEqual,
  parseDefaultLibraryView,
  type DefaultLibraryView,
} from "@/lib/library-filter"
import {
  deriveEffectiveOwnership,
  effectiveAmount,
  normalizePlatformName,
  sumExtraExpenses,
} from "@/lib/game-utils"

// Default stores/plans are provisioned exclusively by `prisma/seed.ts`
// (run via `npm run db:seed` locally or the dex-init container in Docker).
// Do not seed at request time: writing during GET renders breaks caching
// and races across concurrent requests.

export async function saveDefaultLibraryView(rawView: DefaultLibraryView) {
  try {
    const authResult = await requireActionUser()
    if (!authResult.ok) return { success: false as const, error: authResult.error }

    const view = parseDefaultLibraryView(rawView)
    await prisma.user.update({
      where: { id: authResult.user.id },
      data: {
        defaultLibraryView: areLibraryViewsEqual(view, DEFAULT_LIBRARY_VIEW)
          ? Prisma.DbNull
          : (view as unknown as Prisma.InputJsonValue),
      },
    })

    revalidateSettingsPaths(authResult.user.id)
    return { success: true as const, data: view }
  } catch (error) {
    console.error("[settings] save default library view error:", error)
    return { success: false as const, error: "Erro ao gardar a vista predeterminada." }
  }
}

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

    revalidateSettingsPaths(authResult.user.id)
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

    revalidateSettingsPaths(authResult.user.id)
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

      revalidateSettingsPaths(authResult.user.id)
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

      revalidateSettingsPaths(authResult.user.id)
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
        displayName: true,
        email: true,
        createdAt: true,
        customPlatforms: { select: { name: true } },
        stores: { select: { name: true } },
        plans: { select: { name: true } },
        libraryEntries: {
          select: {
            rating: true,
            publicReview: true,
            isFavorite: true,
            ownership: true,
            quickNotes: true,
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
                companions: {
                  select: { companion: { select: { name: true } } },
                  orderBy: { companion: { name: "asc" } },
                },
                rating: true,
                review: true,
                isPhysical: true,
                purchaseGifted: true,
                purchasePrice: true,
                purchaseSharePercent: true,
                purchaseDate: true,
                purchaseStore: { select: { name: true } },
                saleGifted: true,
                salePrice: true,
                saleSharePercent: true,
                saleDate: true,
                saleStore: { select: { name: true } },
                extraExpenses: true,
                includedInPlan: true,
                plan: { select: { name: true } },
                otherAcquisition: true,
                journalEntries: {
                  select: {
                    title: true,
                    content: true,
                    isReview: true,
                    imageUrl: true,
                    createdAt: true,
                  },
                },
              },
            },
          },
        },
      },
    })
    return {
      success: true,
      data: data
        ? { version: 2, exportedAt: new Date().toISOString(), ...data }
        : null,
    }
  } catch (error) {
    console.error("Error exporting user data:", error)
    return { success: false, error: "Erro ao exportar datos." }
  }
}

function csvCell(value: unknown): string {
  const str = value == null ? "" : String(value)
  return `"${str.replace(/"/g, '""')}"`
}

export async function exportUserCsv() {
  try {
    const authResult = await requireActionUser()
    if (!authResult.ok) return { success: false, error: authResult.error }

    const limitResult = await rateLimit(`export:${authResult.user.id}`, 5, 60_000)
    if (!limitResult.allowed) {
      return { success: false, error: rateLimitError(limitResult.retryAfterSeconds).error }
    }

    const entries = await prisma.libraryEntry.findMany({
      where: { userId: authResult.user.id },
      select: {
        isFavorite: true,
        ownership: true,
        rating: true,
        game: { select: { title: true } },
        playthroughs: {
          orderBy: { updatedAt: "desc" },
          select: {
            status: true,
            platform: true,
            companions: {
              select: { companion: { select: { name: true } } },
              orderBy: { companion: { name: "asc" } },
            },
            rating: true,
            startDate: true,
            endDate: true,
            isPhysical: true,
            purchaseGifted: true,
            purchasePrice: true,
            purchaseSharePercent: true,
            purchaseDate: true,
            purchaseStore: { select: { name: true } },
            saleGifted: true,
            salePrice: true,
            saleSharePercent: true,
            saleDate: true,
            saleStore: { select: { name: true } },
            extraExpenses: true,
            includedInPlan: true,
            plan: { select: { name: true } },
            otherAcquisition: true,
          },
        },
      },
      orderBy: { updatedAt: "desc" },
    })

    const header = [
      "Xogo",
      "Estado",
      "Plataforma",
      "Compañía",
      "Favorito",
      "Posesión",
      "Valoración",
      "Inicio",
      "Fin",
      "Prezo compra",
      "Gastos",
      "Tenda",
      "Prezo venda",
      "Plan",
    ].join(",")

    const lines: string[] = [header]
    for (const entry of entries) {
      const effectiveOwnership = deriveEffectiveOwnership(entry.playthroughs, entry.ownership)
      if (entry.playthroughs.length === 0) {
        lines.push(
          [
            csvCell(entry.game.title),
            csvCell("WISH"),
            csvCell(""),
            csvCell(""),
            csvCell(entry.isFavorite ? "Si" : "Non"),
            csvCell(effectiveOwnership ?? ""),
            csvCell(entry.rating ?? ""),
            csvCell(""),
            csvCell(""),
            csvCell(""),
            csvCell(""),
            csvCell(""),
            csvCell(""),
            csvCell(""),
          ].join(",")
        )
        continue
      }
      for (const p of entry.playthroughs) {
        const expensesSum = sumExtraExpenses(p.extraExpenses)
        lines.push(
          [
            csvCell(entry.game.title),
            csvCell(p.status),
            csvCell(p.platform),
            csvCell(p.companions.map(({ companion }) => companion.name).join(", ")),
            csvCell(entry.isFavorite ? "Si" : "Non"),
            csvCell(effectiveOwnership ?? ""),
            csvCell(p.rating ?? entry.rating ?? ""),
            csvCell(p.startDate ?? ""),
            csvCell(p.endDate ?? ""),
            csvCell(effectiveAmount(p.purchasePrice, p.purchaseSharePercent) ?? ""),
            csvCell(expensesSum > 0 ? expensesSum : ""),
            csvCell(p.purchaseStore?.name ?? ""),
            csvCell(effectiveAmount(p.salePrice, p.saleSharePercent) ?? ""),
            csvCell(p.includedInPlan ? p.plan?.name ?? "Plan" : ""),
          ].join(",")
        )
      }
    }

    return { success: true, csv: "\uFEFF" + lines.join("\n") }
  } catch (error) {
    console.error("Error exporting CSV:", error)
    return { success: false, error: "Erro ao exportar CSV." }
  }
}

interface BackupPlaythrough {
  status?: string
  platform?: string
  companions?: { companion?: { name?: string } }[]
  startDate?: string | null
  endDate?: string | null
  rating?: number | null
  review?: string | null
  isPhysical?: boolean
  purchaseGifted?: boolean
  purchasePrice?: number | null
  purchaseSharePercent?: number | null
  purchaseDate?: string | null
  purchaseStore?: { name?: string } | null
  saleGifted?: boolean
  salePrice?: number | null
  saleSharePercent?: number | null
  saleDate?: string | null
  saleStore?: { name?: string } | null
  extraExpenses?: number[]
  includedInPlan?: boolean
  plan?: { name?: string } | null
  otherAcquisition?: string | null
  journalEntries?: {
    title?: string | null
    content?: string
    isReview?: boolean
    imageUrl?: string | null
  }[]
}

interface BackupLibraryEntry {
  rating?: number | null
  publicReview?: string | null
  isFavorite?: boolean
  ownership?: string | null
  quickNotes?: string | null
  game?: { id?: string; title?: string; coverUrl?: string | null }
  playthroughs?: BackupPlaythrough[]
  gameCanvas?: { content?: string | null } | null
}

function sanitizeImageUrl(url?: string | null, allowLocalUpload = false): string | null {
  if (typeof url !== "string") return null
  const trimmed = url.trim()
  if (!trimmed || trimmed.length > 500) return null
  if (allowLocalUpload && /^\/uploads\/[a-zA-Z0-9._-]+$/.test(trimmed)) {
    return trimmed
  }
  try {
    const parsed = new URL(trimmed)
    return parsed.protocol === "https:" ? trimmed : null
  } catch {
    return null
  }
}

function slugId(prefix: string, title: string): string {
  const slug = title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 64)
  return `${prefix}-${slug || "game"}`
}

export async function importUserBackup(jsonString: string) {
  try {
    const authResult = await requireActionUser()
    if (!authResult.ok) return { success: false, error: authResult.error }
    const userId = authResult.user.id

    const limitResult = await rateLimit(`import:${userId}`, 5, 60_000)
    if (!limitResult.allowed) {
      return { success: false, error: rateLimitError(limitResult.retryAfterSeconds).error }
    }

    if (typeof jsonString !== "string" || jsonString.length > 10_000_000) {
      return { success: false, error: "Arquivo demasiado grande ou inválido." }
    }

    let parsed: {
      customPlatforms?: { name?: string }[]
      stores?: { name?: string }[]
      plans?: { name?: string }[]
      libraryEntries?: BackupLibraryEntry[]
    }
    try {
      parsed = JSON.parse(jsonString)
    } catch {
      return { success: false, error: "O arquivo non é un JSON válido." }
    }

    if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.libraryEntries)) {
      return { success: false, error: "Formato de copia de seguridade non recoñecido." }
    }

    let importedGames = 0
    let skippedGames = 0
    let importedPlaythroughs = 0

    await prisma.$transaction(async (tx) => {
      for (const p of parsed.customPlatforms ?? []) {
        const name = normalizeTextInput(p?.name, MAX_ENTITY_NAME_LENGTH)
        if (!name) continue
        const exists = await tx.customPlatform.findFirst({
          where: { userId, name: { equals: name, mode: "insensitive" } },
          select: { id: true },
        })
        if (!exists) await tx.customPlatform.create({ data: { name, userId } })
      }

      const storeCache = new Map<string, string>()
      const resolveStoreId = async (name?: string | null): Promise<string | null> => {
        const clean = normalizeTextInput(name, MAX_ENTITY_NAME_LENGTH)
        if (!clean) return null
        const key = clean.toLowerCase()
        if (storeCache.has(key)) return storeCache.get(key)!
        const existing = await tx.store.findFirst({
          where: { name: { equals: clean, mode: "insensitive" }, OR: [{ isDefault: true }, { userId }] },
          select: { id: true },
        })
        if (existing) {
          storeCache.set(key, existing.id)
          return existing.id
        }
        const created = await tx.store.create({ data: { name: clean, isDefault: false, userId }, select: { id: true } })
        storeCache.set(key, created.id)
        return created.id
      }

      const planCache = new Map<string, string>()
      const resolvePlanId = async (name?: string | null): Promise<string | null> => {
        const clean = normalizeTextInput(name, MAX_ENTITY_NAME_LENGTH)
        if (!clean) return null
        const key = clean.toLowerCase()
        if (planCache.has(key)) return planCache.get(key)!
        const existing = await tx.plan.findFirst({
          where: { name: { equals: clean, mode: "insensitive" }, OR: [{ isDefault: true }, { userId }] },
          select: { id: true },
        })
        if (existing) {
          planCache.set(key, existing.id)
          return existing.id
        }
        const created = await tx.plan.create({ data: { name: clean, isDefault: false, userId }, select: { id: true } })
        planCache.set(key, created.id)
        return created.id
      }

      for (const s of parsed.stores ?? []) await resolveStoreId(s?.name)
      for (const pl of parsed.plans ?? []) await resolvePlanId(pl?.name)

      for (const item of parsed.libraryEntries ?? []) {
        const title = normalizeTextInput(item?.game?.title, 200)
        if (!title) continue
        const gameId = normalizeTextInput(item?.game?.id, 120) || slugId("import", title)

        await tx.game.upsert({
          where: { id: gameId },
          create: { id: gameId, title, coverUrl: sanitizeImageUrl(item.game?.coverUrl, false) },
          update: {},
        })

        const existingEntry = await tx.libraryEntry.findUnique({
          where: { userId_gameId: { userId, gameId } },
          select: { id: true },
        })
        if (existingEntry) {
          skippedGames++
          continue
        }

        const quickNotes = normalizeTextInput(item.quickNotes ?? item.gameCanvas?.content, 40_000)
        const entry = await tx.libraryEntry.create({
          data: {
            userId,
            gameId,
            rating: normalizeRating(item.rating),
            publicReview: normalizeTextInput(item.publicReview),
            isFavorite: Boolean(item.isFavorite),
            ownership: isOwnershipStatus(item.ownership) ? item.ownership : null,
            quickNotes,
          },
          select: { id: true },
        })
        importedGames++

        for (const pt of item.playthroughs ?? []) {
          const status: PlaythroughStatus = isPlaythroughStatus(pt.status) ? pt.status : "NOT_STARTED"
          const includedInPlan = Boolean(pt.includedInPlan)
          const otherAcquisition = includedInPlan ? null : normalizeOtherAcquisition(pt.otherAcquisition)
          const isNonPurchase = includedInPlan || otherAcquisition !== null
          const isPhysical = isNonPurchase
            ? otherAcquisition === "ALREADY_OWNED"
            : pt.isPhysical !== false
          const purchaseGifted = !isNonPurchase && Boolean(pt.purchaseGifted)
          const saleGifted = !isNonPurchase && Boolean(pt.saleGifted)
          const purchaseStoreId =
            isNonPurchase || purchaseGifted ? null : await resolveStoreId(pt.purchaseStore?.name)
          const saleStoreId =
            isNonPurchase || saleGifted ? null : await resolveStoreId(pt.saleStore?.name)
          const planId = includedInPlan ? await resolvePlanId(pt.plan?.name) : null
          const companionNames = Array.isArray(pt.companions)
            ? pt.companions.map((item) => item?.companion?.name ?? "")
            : []
          const companionIds = await resolveCompanionIds(userId, companionNames, tx)

          const createdPt = await tx.playthrough.create({
            data: {
              libraryEntryId: entry.id,
              status,
              platform: normalizePlatformName(
                normalizeTextInput(pt.platform, MAX_ENTITY_NAME_LENGTH) || "PC"
              ),
              startDate: normalizePartialDateString(pt.startDate),
              endDate: normalizePartialDateString(pt.endDate),
              rating: normalizeRating(pt.rating),
              review: normalizeTextInput(pt.review),
              isPhysical,
              purchaseGifted,
              purchasePrice: isNonPurchase || purchaseGifted ? null : normalizePrice(pt.purchasePrice),
              purchaseSharePercent:
                isNonPurchase || purchaseGifted
                  ? null
                  : normalizeSharePercent(pt.purchaseSharePercent),
              purchaseStoreId,
              purchaseDate: isNonPurchase ? null : normalizePartialDateString(pt.purchaseDate),
              saleGifted,
              salePrice: isNonPurchase || saleGifted ? null : normalizePrice(pt.salePrice),
              saleSharePercent:
                isNonPurchase || saleGifted ? null : normalizeSharePercent(pt.saleSharePercent),
              saleStoreId,
              saleDate: isNonPurchase ? null : normalizePartialDateString(pt.saleDate),
              extraExpenses: isNonPurchase ? [] : normalizeExtraExpenses(pt.extraExpenses),
              includedInPlan,
              planId,
              otherAcquisition,
              ...(companionIds.length > 0
                ? { companions: { create: companionConnections(companionIds) } }
                : {}),
            },
            select: { id: true },
          })
          importedPlaythroughs++

          for (const je of pt.journalEntries ?? []) {
            const content = normalizeTextInput(je.content, 40_000) ?? ""
            const jeTitle = normalizeTextInput(je.title, 140)
            if (!content && !jeTitle) continue
            await tx.playthroughJournalEntry.create({
              data: {
                playthroughId: createdPt.id,
                title: jeTitle,
                content,
                isReview: Boolean(je.isReview),
                imageUrl: sanitizeImageUrl(je.imageUrl, true),
                privacyLevel: "PRIVATE",
              },
            })
          }
        }
      }
    })

    revalidateSettingsPaths(userId, { includeLibrary: true })
    revalidatePath("/")
    revalidatePath("/stats")
    return {
      success: true,
      summary: { importedGames, skippedGames, importedPlaythroughs },
    }
  } catch (error) {
    console.error("[importUserBackup] Error:", error)
    return { success: false, error: "Erro ao importar a copia de seguridade." }
  }
}
