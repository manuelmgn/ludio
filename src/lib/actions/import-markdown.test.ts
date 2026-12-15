import { beforeEach, describe, expect, it, vi } from "vitest"

const prismaMock = vi.hoisted(() => ({
  libraryEntry: { deleteMany: vi.fn() },
  game: { deleteMany: vi.fn(), findMany: vi.fn() },
  libraryImage: { findMany: vi.fn() },
  playthroughJournalEntry: { findMany: vi.fn() },
  user: { findMany: vi.fn() },
  $transaction: vi.fn(),
}))

const deleteLocalUploadMock = vi.hoisted(() => vi.fn())

vi.mock("@/lib/prisma", () => ({ prisma: prismaMock }))
vi.mock("@/lib/auth-user", () => ({ getAuthenticatedUser: vi.fn() }))
vi.mock("@/lib/api/games", () => ({ searchGames: vi.fn() }))
vi.mock("@/lib/storage", () => ({ deleteLocalUpload: deleteLocalUploadMock }))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), updateTag: vi.fn() }))

import { getAuthenticatedUser } from "@/lib/auth-user"
import { rollbackImportRun } from "./import-markdown"

const authUserMock = vi.mocked(getAuthenticatedUser)

beforeEach(() => {
  vi.clearAllMocks()
  authUserMock.mockResolvedValue({ id: "user-1" } as never)
  prismaMock.$transaction.mockImplementation((callback) => callback(prismaMock))
  prismaMock.libraryEntry.deleteMany.mockResolvedValue({ count: 2 })
  prismaMock.game.deleteMany.mockResolvedValue({ count: 1 })
  prismaMock.libraryImage.findMany.mockResolvedValue([])
  prismaMock.game.findMany.mockResolvedValue([])
  prismaMock.playthroughJournalEntry.findMany.mockResolvedValue([])
  prismaMock.user.findMany.mockResolvedValue([])
  deleteLocalUploadMock.mockResolvedValue(undefined)
})

describe("rollbackImportRun", () => {
  it("deletes owned entries, orphan local md- games, and unreferenced uploads only", async () => {
    prismaMock.libraryImage.findMany.mockResolvedValue([{ url: "/uploads/still-used.png" }])

    const res = await rollbackImportRun({
      entryIds: ["entry-1", "entry-2"],
      localGameIds: ["md-local-game", "igdb-123"],
      uploadedUrls: [
        "/uploads/orphan-1.png",
        "/uploads/orphan-2.mp4",
        "/uploads/still-used.png",
        "/etc/passwd",
      ],
    })

    expect(res).toEqual({ success: true, deletedEntries: 2, deletedFiles: 2 })
    expect(prismaMock.libraryEntry.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: ["entry-1", "entry-2"] }, userId: "user-1" },
    })
    expect(prismaMock.game.deleteMany).toHaveBeenCalledWith({
      where: {
        id: { in: ["md-local-game"] },
        libraryEntries: { none: {} },
      },
    })
    expect(deleteLocalUploadMock).toHaveBeenCalledTimes(2)
    expect(deleteLocalUploadMock).toHaveBeenCalledWith("/uploads/orphan-1.png")
    expect(deleteLocalUploadMock).toHaveBeenCalledWith("/uploads/orphan-2.mp4")
  })

  it("rejects unauthenticated requests", async () => {
    authUserMock.mockResolvedValue(null)
    const res = await rollbackImportRun({ entryIds: ["entry-1"] })
    expect(res.success).toBe(false)
    expect(prismaMock.$transaction).not.toHaveBeenCalled()
    expect(deleteLocalUploadMock).not.toHaveBeenCalled()
  })
})
