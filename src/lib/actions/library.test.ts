import { beforeEach, describe, expect, it, vi } from "vitest"

const prismaMock = vi.hoisted(() => ({
  game: { findUnique: vi.fn() },
  libraryEntry: {
    upsert: vi.fn(),
    update: vi.fn(),
    findUnique: vi.fn(),
    delete: vi.fn(),
  },
  playthrough: {
    create: vi.fn(),
    findUnique: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  store: { count: vi.fn() },
  plan: { count: vi.fn() },
  companion: { upsert: vi.fn() },
}))

vi.mock("@/lib/prisma", () => ({ prisma: prismaMock }))
vi.mock("@/lib/api/games", () => ({
  syncGameMetadataIfMissing: vi.fn(),
}))
vi.mock("@/lib/auth-user", () => ({
  getAuthenticatedUser: vi.fn(),
}))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), updateTag: vi.fn() }))

import { getAuthenticatedUser } from "@/lib/auth-user"
import { syncGameMetadataIfMissing } from "@/lib/api/games"
import { addGameToLibrary, updatePlaythrough, updateLibraryReview } from "./library"

const authUserMock = vi.mocked(getAuthenticatedUser)
const syncGameMock = vi.mocked(syncGameMetadataIfMissing)

const baseData = {
  status: "PLAYING" as const,
  platform: "PC",
}

function mockOwnedPlaythrough(
  overrides: Partial<{
    includedInPlan: boolean
    otherAcquisition: string | null
    isPhysical: boolean
    purchaseGifted: boolean
    saleGifted: boolean
    startDate: string | null
    endDate: string | null
  }> = {}
) {
  prismaMock.playthrough.findUnique.mockResolvedValue({
    id: "pt-1",
    includedInPlan: false,
    otherAcquisition: null,
    isPhysical: true,
    purchaseGifted: false,
    purchaseStoreId: null,
    saleGifted: false,
    saleStoreId: null,
    planId: null,
    platform: "PC",
    rating: null,
    review: null,
    purchasePrice: null,
    purchaseDate: null,
    salePrice: null,
    saleDate: null,
    startDate: null,
    endDate: null,
    libraryEntry: { userId: "user-1" },
    ...overrides,
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  authUserMock.mockResolvedValue({ id: "user-1" } as never)
  prismaMock.game.findUnique.mockResolvedValue({ id: "game-1" })
  prismaMock.store.count.mockResolvedValue(0)
  prismaMock.plan.count.mockResolvedValue(0)
  prismaMock.libraryEntry.upsert.mockResolvedValue({
    id: "entry-1",
    rating: null,
    publicReview: null,
  })
  prismaMock.playthrough.create.mockResolvedValue({ id: "pt-1" })
  prismaMock.companion.upsert.mockImplementation(({ create }) =>
    Promise.resolve({ id: `companion-${create.normalizedName}` })
  )
})

describe("addGameToLibrary", () => {
  it("rejects anonymous users", async () => {
    authUserMock.mockResolvedValue(null as never)
    const res = await addGameToLibrary("game-1", baseData)
    expect(res.success).toBe(false)
    expect(prismaMock.playthrough.create).not.toHaveBeenCalled()
  })

  it("rejects an unknown game id", async () => {
    prismaMock.game.findUnique.mockResolvedValue(null)
    const res = await addGameToLibrary("game-404", baseData)
    expect(res.success).toBe(false)
    expect(res.error).toContain("catálogo")
    expect(syncGameMock).not.toHaveBeenCalled()
  })

  it("syncs missing numeric IGDB games before adding to library", async () => {
    prismaMock.game.findUnique.mockResolvedValue(null)
    syncGameMock.mockResolvedValue({ id: "12345" } as never)
    const res = await addGameToLibrary("12345", baseData)
    expect(syncGameMock).toHaveBeenCalledWith("12345")
    expect(res.success).toBe(true)
  })

  it("rejects an invalid status instead of trusting the client", async () => {
    const res = await addGameToLibrary("game-1", {
      ...baseData,
      status: "HACKED" as never,
    })
    expect(res.success).toBe(false)
    expect(prismaMock.libraryEntry.upsert).not.toHaveBeenCalled()
  })

  it("rejects impossible dates without creating or clearing data", async () => {
    const res = await addGameToLibrary("game-1", {
      ...baseData,
      startDate: "2026-02-31",
      endDate: "2026-03-01",
    })
    expect(res.success).toBe(false)
    expect(res.error).toContain("datas")
    expect(prismaMock.libraryEntry.upsert).not.toHaveBeenCalled()
    expect(prismaMock.playthrough.create).not.toHaveBeenCalled()
  })

  it("rejects an inverted playthrough date range", async () => {
    const res = await addGameToLibrary("game-1", {
      ...baseData,
      startDate: "2026",
      endDate: "2025-12",
    })
    expect(res.success).toBe(false)
    expect(prismaMock.playthrough.create).not.toHaveBeenCalled()
  })

  it("creates a playthrough for non-wish statuses", async () => {
    const res = await addGameToLibrary("game-1", baseData)
    expect(res.success).toBe(true)
    expect(prismaMock.playthrough.create).toHaveBeenCalledOnce()
    expect(res.playthroughId).toBe("pt-1")
  })

  it("creates and associates normalized companions", async () => {
    const res = await addGameToLibrary("game-1", {
      ...baseData,
      companions: [" Ana ", "Bruno", "ana"],
    })
    expect(res.success).toBe(true)
    expect(prismaMock.companion.upsert).toHaveBeenCalledTimes(2)
    expect(prismaMock.companion.upsert).toHaveBeenNthCalledWith(1, {
      where: { userId_normalizedName: { userId: "user-1", normalizedName: "ana" } },
      create: { userId: "user-1", name: "Ana", normalizedName: "ana" },
      update: {},
      select: { id: true },
    })
    expect(prismaMock.playthrough.create.mock.calls[0][0].data.companions).toEqual({
      create: [
        { companion: { connect: { id: "companion-ana" } } },
        { companion: { connect: { id: "companion-bruno" } } },
      ],
    })
  })

  it("creates no playthrough for WISH", async () => {
    const res = await addGameToLibrary("game-1", { ...baseData, status: "WISH" })
    expect(res.success).toBe(true)
    expect(prismaMock.playthrough.create).not.toHaveBeenCalled()
    expect(res.playthroughId).toBeUndefined()
  })

  it("rejects stores owned by another user", async () => {
    prismaMock.store.count.mockResolvedValue(0) // requested 1, accessible 0
    const res = await addGameToLibrary("game-1", {
      ...baseData,
      purchaseStoreId: "store-of-other-user",
    })
    expect(res.success).toBe(false)
    expect(res.error).toContain("Tenda")
  })

  it("clamps out-of-range ratings to null", async () => {
    await addGameToLibrary("game-1", { ...baseData, rating: 99 })
    const createCall = prismaMock.playthrough.create.mock.calls[0][0]
    expect(createCall.data.rating).toBeNull()
  })

  it("allows buying and selling at the same store (deduplicated store IDs)", async () => {
    prismaMock.store.count.mockResolvedValue(1)
    const res = await addGameToLibrary("game-1", {
      ...baseData,
      purchaseStoreId: "store-cex",
      saleStoreId: "store-cex",
    })
    expect(res.success).toBe(true)
    expect(prismaMock.store.count).toHaveBeenCalledWith({
      where: {
        id: { in: ["store-cex"] },
        OR: [{ isDefault: true }, { userId: "user-1" }],
      },
    })
  })

  it("persists isPhysical for purchase playthroughs (default true, explicit false allowed)", async () => {
    await addGameToLibrary("game-1", { ...baseData, purchasePrice: 59.99 })
    expect(prismaMock.playthrough.create.mock.calls[0][0].data.isPhysical).toBe(true)

    await addGameToLibrary("game-1", { ...baseData, purchasePrice: 59.99, isPhysical: false })
    expect(prismaMock.playthrough.create.mock.calls[1][0].data.isPhysical).toBe(false)
  })

  it("forces isPhysical false for plan playthroughs", async () => {
    await addGameToLibrary("game-1", {
      ...baseData,
      includedInPlan: true,
      isPhysical: true,
    })
    expect(prismaMock.playthrough.create.mock.calls[0][0].data.isPhysical).toBe(false)
  })

  it("sets isPhysical true only for ALREADY_OWNED in Outros mode", async () => {
    await addGameToLibrary("game-1", {
      ...baseData,
      otherAcquisition: "ALREADY_OWNED",
      isPhysical: false,
    })
    expect(prismaMock.playthrough.create.mock.calls[0][0].data.isPhysical).toBe(true)

    await addGameToLibrary("game-1", {
      ...baseData,
      otherAcquisition: "DOWNLOADED",
      isPhysical: true,
    })
    expect(prismaMock.playthrough.create.mock.calls[1][0].data.isPhysical).toBe(false)
  })
})

describe("updatePlaythrough", () => {
  it("rejects when the playthrough belongs to another user (IDOR)", async () => {
    prismaMock.playthrough.findUnique.mockResolvedValue({
      id: "pt-1",
      includedInPlan: false,
      libraryEntry: { userId: "user-2" },
    })
    const res = await updatePlaythrough("pt-1", "game-1", {
      status: "COMPLETED",
      platform: "PC",
    })
    expect(res.success).toBe(false)
    expect(prismaMock.playthrough.update).not.toHaveBeenCalled()
  })

  it("updates when the playthrough belongs to the user", async () => {
    mockOwnedPlaythrough()
    const res = await updatePlaythrough("pt-1", "game-1", {
      status: "COMPLETED",
      platform: "PS5",
      rating: 5,
    })
    expect(res.success).toBe(true)
    expect(prismaMock.playthrough.update).toHaveBeenCalledOnce()
    expect(prismaMock.playthrough.update.mock.calls[0][0].data.companions).toBeUndefined()
    expect(prismaMock.companion.upsert).not.toHaveBeenCalled()
  })

  it("rejects invalid dates without overwriting the stored values", async () => {
    mockOwnedPlaythrough({ startDate: "2025-01-01", endDate: "2025-02-01" })
    const res = await updatePlaythrough("pt-1", "game-1", {
      status: "COMPLETED",
      platform: "PC",
      startDate: "2026-02-31",
    })
    expect(res.success).toBe(false)
    expect(prismaMock.playthrough.update).not.toHaveBeenCalled()
  })

  it("rejects an update whose effective start/end range is inverted", async () => {
    mockOwnedPlaythrough({ startDate: "2025", endDate: "2024-12" })
    const res = await updatePlaythrough("pt-1", "game-1", {
      status: "COMPLETED",
      platform: "PC",
    })
    expect(res.success).toBe(false)
    expect(prismaMock.playthrough.update).not.toHaveBeenCalled()
  })

  it("replaces the companions when a list is supplied", async () => {
    mockOwnedPlaythrough()
    const res = await updatePlaythrough("pt-1", "game-1", {
      status: "COMPLETED",
      platform: "PS5",
      companions: ["Ana", "Bruno"],
    })
    expect(res.success).toBe(true)
    expect(prismaMock.playthrough.update.mock.calls[0][0].data.companions).toEqual({
      deleteMany: {},
      create: [
        { companion: { connect: { id: "companion-ana" } } },
        { companion: { connect: { id: "companion-bruno" } } },
      ],
    })
  })

  it("clears the associations for an empty companion list", async () => {
    mockOwnedPlaythrough()
    const res = await updatePlaythrough("pt-1", "game-1", {
      status: "COMPLETED",
      platform: "PS5",
      companions: [],
    })
    expect(res.success).toBe(true)
    expect(prismaMock.companion.upsert).not.toHaveBeenCalled()
    expect(prismaMock.playthrough.update.mock.calls[0][0].data.companions).toEqual({
      deleteMany: {},
      create: [],
    })
  })

  it("saves otherAcquisition and clears purchase/sale/plan fields", async () => {
    mockOwnedPlaythrough()
    const res = await updatePlaythrough("pt-1", "game-1", {
      status: "PLAYING",
      platform: "PC",
      includedInPlan: false,
      otherAcquisition: "BORROWED",
      purchasePrice: 50,
      salePrice: 20,
    })
    expect(res.success).toBe(true)
    const updateData = prismaMock.playthrough.update.mock.calls[0][0].data
    expect(updateData.otherAcquisition).toBe("BORROWED")
    expect(updateData.includedInPlan).toBe(false)
    expect(updateData.planId).toBeNull()
    expect(updateData.purchasePrice).toBeNull()
    expect(updateData.salePrice).toBeNull()
  })

  it("rejects invalid otherAcquisition values", async () => {
    mockOwnedPlaythrough()
    const res = await updatePlaythrough("pt-1", "game-1", {
      status: "PLAYING",
      platform: "PC",
      otherAcquisition: "INVALID" as never,
    })
    expect(res.success).toBe(false)
    expect(prismaMock.playthrough.update).not.toHaveBeenCalled()
  })

  it("saves purchaseGifted and saleGifted while clearing their price/store and keeping dates", async () => {
    mockOwnedPlaythrough()
    const res = await updatePlaythrough("pt-1", "game-1", {
      status: "COMPLETED",
      platform: "PS5",
      includedInPlan: false,
      purchaseGifted: true,
      purchasePrice: 60,
      purchaseStoreId: "store-1",
      purchaseDate: "2026-01-10",
      saleGifted: true,
      salePrice: 30,
      saleStoreId: "store-2",
      saleDate: "2026-05-20",
    })
    expect(res.success).toBe(true)
    const updateData = prismaMock.playthrough.update.mock.calls[0][0].data
    expect(updateData.purchaseGifted).toBe(true)
    expect(updateData.purchasePrice).toBeNull()
    expect(updateData.purchaseStoreId).toBeNull()
    expect(updateData.purchaseDate).toBe("2026-01-10")
    expect(updateData.saleGifted).toBe(true)
    expect(updateData.salePrice).toBeNull()
    expect(updateData.saleStoreId).toBeNull()
    expect(updateData.saleDate).toBe("2026-05-20")
  })

  it("persists isPhysical in purchase mode and preserves it when omitted", async () => {
    mockOwnedPlaythrough()
    await updatePlaythrough("pt-1", "game-1", {
      status: "PLAYING",
      platform: "PC",
      isPhysical: false,
    })
    expect(prismaMock.playthrough.update.mock.calls[0][0].data.isPhysical).toBe(false)

    mockOwnedPlaythrough({ isPhysical: false })
    await updatePlaythrough("pt-1", "game-1", {
      status: "COMPLETED",
      platform: "PC",
    })
    expect(prismaMock.playthrough.update.mock.calls[1][0].data.isPhysical).toBe(false)
  })

  it("overrides isPhysical according to non-purchase acquisition mode", async () => {
    mockOwnedPlaythrough()
    await updatePlaythrough("pt-1", "game-1", {
      status: "PLAYING",
      platform: "PC",
      includedInPlan: true,
      isPhysical: true,
    })
    expect(prismaMock.playthrough.update.mock.calls[0][0].data.isPhysical).toBe(false)

    mockOwnedPlaythrough()
    await updatePlaythrough("pt-1", "game-1", {
      status: "PLAYING",
      platform: "PC",
      includedInPlan: false,
      otherAcquisition: "ALREADY_OWNED",
      isPhysical: false,
    })
    expect(prismaMock.playthrough.update.mock.calls[1][0].data.isPhysical).toBe(true)

    mockOwnedPlaythrough()
    await updatePlaythrough("pt-1", "game-1", {
      status: "PLAYING",
      platform: "PC",
      includedInPlan: false,
      otherAcquisition: "BORROWED",
      isPhysical: true,
    })
    expect(prismaMock.playthrough.update.mock.calls[2][0].data.isPhysical).toBe(false)
  })
})

describe("updateLibraryReview", () => {
  it("rejects updates for another user's entry", async () => {
    prismaMock.libraryEntry.findUnique.mockResolvedValue(null)
    const res = await updateLibraryReview("game-1", 4, "Gran xogo")
    expect(res.success).toBe(false)
    expect(prismaMock.libraryEntry.update).not.toHaveBeenCalled()
  })

  it("normalizes ratings before saving", async () => {
    prismaMock.libraryEntry.findUnique.mockResolvedValue({ id: "entry-1" })
    const res = await updateLibraryReview("game-1", 42, "Gran xogo")
    expect(res.success).toBe(true)
    expect(prismaMock.libraryEntry.update.mock.calls[0][0].data.rating).toBeNull()
  })
})
