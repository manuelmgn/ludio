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
}))

vi.mock("@/lib/prisma", () => ({ prisma: prismaMock }))
vi.mock("@/lib/auth-user", () => ({
  getAuthenticatedUser: vi.fn(),
}))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), updateTag: vi.fn() }))

import { getAuthenticatedUser } from "@/lib/auth-user"
import { addGameToLibrary, updatePlaythrough, updateLibraryReview } from "./library"

const authUserMock = vi.mocked(getAuthenticatedUser)

const baseData = {
  status: "PLAYING" as const,
  platform: "PC",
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
  })

  it("rejects an invalid status instead of trusting the client", async () => {
    const res = await addGameToLibrary("game-1", {
      ...baseData,
      status: "HACKED" as never,
    })
    expect(res.success).toBe(false)
    expect(prismaMock.libraryEntry.upsert).not.toHaveBeenCalled()
  })

  it("creates a playthrough for non-wish statuses", async () => {
    const res = await addGameToLibrary("game-1", baseData)
    expect(res.success).toBe(true)
    expect(prismaMock.playthrough.create).toHaveBeenCalledOnce()
    expect(res.playthroughId).toBe("pt-1")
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
    prismaMock.playthrough.findUnique.mockResolvedValue({
      id: "pt-1",
      includedInPlan: false,
      purchaseStoreId: null,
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
    })
    const res = await updatePlaythrough("pt-1", "game-1", {
      status: "COMPLETED",
      platform: "PS5",
      rating: 5,
    })
    expect(res.success).toBe(true)
    expect(prismaMock.playthrough.update).toHaveBeenCalledOnce()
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
