import { beforeEach, describe, expect, it, vi } from "vitest"

const prismaMock = vi.hoisted(() => ({
  user: { findUnique: vi.fn(), update: vi.fn() },
  game: { upsert: vi.fn() },
  customPlatform: { findFirst: vi.fn(), create: vi.fn() },
  store: { findFirst: vi.fn(), create: vi.fn() },
  plan: { findFirst: vi.fn(), create: vi.fn() },
  companion: { upsert: vi.fn() },
  libraryEntry: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
  },
  playthrough: { create: vi.fn() },
  playthroughJournalEntry: { create: vi.fn() },
  $transaction: vi.fn(),
}))

vi.mock("@/lib/prisma", () => ({
  prisma: prismaMock,
  isPrismaUniqueConstraintError: vi.fn(),
}))
vi.mock("@/lib/auth-user", () => ({ getAuthenticatedUser: vi.fn() }))
vi.mock("@/lib/rate-limit", () => ({
  rateLimit: vi.fn().mockResolvedValue({ allowed: true }),
}))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), updateTag: vi.fn() }))

import { getAuthenticatedUser } from "@/lib/auth-user"
import { DEFAULT_LIBRARY_VIEW } from "@/lib/library-filter"
import {
  exportUserCsv,
  exportUserData,
  importUserBackup,
  saveDefaultLibraryView,
} from "./settings"

const authUserMock = vi.mocked(getAuthenticatedUser)

beforeEach(() => {
  vi.clearAllMocks()
  authUserMock.mockResolvedValue({ id: "user-1" } as never)
  prismaMock.$transaction.mockImplementation((callback) => callback(prismaMock))
  prismaMock.libraryEntry.findUnique.mockResolvedValue(null)
  prismaMock.libraryEntry.create.mockResolvedValue({ id: "entry-1" })
  prismaMock.playthrough.create.mockResolvedValue({ id: "pt-1" })
  prismaMock.companion.upsert.mockImplementation(({ create }) =>
    Promise.resolve({ id: `companion-${create.normalizedName}` })
  )
})

describe("playthrough companion backups", () => {
  it("includes companion names in JSON exports", async () => {
    prismaMock.user.findUnique.mockResolvedValue({ libraryEntries: [] })
    const res = await exportUserData()

    expect(res.success).toBe(true)
    expect(
      prismaMock.user.findUnique.mock.calls[0][0].select.libraryEntries.select.playthroughs
        .select.companions
    ).toEqual({
      select: { companion: { select: { name: true } } },
      orderBy: { companion: { name: "asc" } },
    })
  })

  it("adds a company column to CSV exports", async () => {
    prismaMock.libraryEntry.findMany.mockResolvedValue([
      {
        isFavorite: false,
        ownership: null,
        rating: null,
        game: { title: "Game" },
        playthroughs: [
          {
            status: "PLAYING",
            platform: "PC",
            rating: null,
            startDate: null,
            endDate: null,
            purchasePrice: null,
            purchaseStore: null,
            salePrice: null,
            includedInPlan: false,
            plan: null,
            companions: [
              { companion: { name: "Ana" } },
              { companion: { name: "Bruno" } },
            ],
          },
        ],
      },
    ])
    const res = await exportUserCsv()

    expect(res.success).toBe(true)
    expect(res.csv).toContain("Compañía")
    expect(res.csv).toContain('"Ana, Bruno"')
  })

  it("restores optional companions from a JSON backup", async () => {
    const res = await importUserBackup(
      JSON.stringify({
        libraryEntries: [
          {
            game: { id: "game-1", title: "Game" },
            playthroughs: [
              {
                status: "PLAYING",
                platform: "PC",
                companions: [{ companion: { name: "Ana" } }, { companion: { name: "Bruno" } }],
              },
            ],
          },
        ],
      })
    )

    expect(res.success).toBe(true)
    expect(prismaMock.companion.upsert).toHaveBeenCalledTimes(2)
    expect(prismaMock.playthrough.create.mock.calls[0][0].data.companions).toEqual({
      create: [
        { companion: { connect: { id: "companion-ana" } } },
        { companion: { connect: { id: "companion-bruno" } } },
      ],
    })
  })

  it("exports and restores isPhysical, gifted flags, and otherAcquisition in JSON backups", async () => {
    prismaMock.user.findUnique.mockResolvedValue({ libraryEntries: [] })
    const exportRes = await exportUserData()
    expect(exportRes.success).toBe(true)
    const ptSelect =
      prismaMock.user.findUnique.mock.calls[0][0].select.libraryEntries.select.playthroughs.select
    expect(ptSelect.isPhysical).toBe(true)
    expect(ptSelect.purchaseGifted).toBe(true)
    expect(ptSelect.saleGifted).toBe(true)
    expect(ptSelect.otherAcquisition).toBe(true)
    expect(ptSelect.extraExpenses).toBe(true)
    expect(ptSelect.purchaseSharePercent).toBe(true)
    expect(ptSelect.saleSharePercent).toBe(true)

    const importRes = await importUserBackup(
      JSON.stringify({
        libraryEntries: [
          {
            game: { id: "game-1", title: "Game" },
            playthroughs: [
              {
                status: "COMPLETED",
                platform: "PS5",
                isPhysical: false,
                purchaseGifted: true,
                purchaseDate: "2026-02-01",
                saleGifted: true,
                saleDate: "2026-06-01",
                extraExpenses: [4.99, 9.99],
              },
              {
                status: "PLAYING",
                platform: "Switch",
                otherAcquisition: "BORROWED",
                extraExpenses: [7.5],
              },
            ],
          },
        ],
      })
    )

    expect(importRes.success).toBe(true)
    const firstPt = prismaMock.playthrough.create.mock.calls[0][0].data
    expect(firstPt.isPhysical).toBe(false)
    expect(firstPt.purchaseGifted).toBe(true)
    expect(firstPt.purchasePrice).toBeNull()
    expect(firstPt.purchaseDate).toBe("2026-02-01")
    expect(firstPt.saleGifted).toBe(true)
    expect(firstPt.salePrice).toBeNull()
    expect(firstPt.saleDate).toBe("2026-06-01")
    expect(firstPt.otherAcquisition).toBeNull()
    expect(firstPt.extraExpenses).toEqual([4.99, 9.99])

    const secondPt = prismaMock.playthrough.create.mock.calls[1][0].data
    expect(secondPt.otherAcquisition).toBe("BORROWED")
    expect(secondPt.isPhysical).toBe(false)
    expect(secondPt.extraExpenses).toEqual([7.5])
  })
})

describe("saveDefaultLibraryView", () => {
  it("persists a sanitized default library view on the user", async () => {
    prismaMock.user.update.mockResolvedValue({ id: "user-1" })
    const res = await saveDefaultLibraryView({
      ...DEFAULT_LIBRARY_VIEW,
      status: "PLAYING",
      groupBy: "year_played",
      viewMode: "list",
      favoritesOnly: true,
    })

    expect(res.success).toBe(true)
    expect(res.data).toEqual({
      ...DEFAULT_LIBRARY_VIEW,
      status: "PLAYING",
      groupBy: "year_played",
      viewMode: "list",
      favoritesOnly: true,
    })
    expect(prismaMock.user.update).toHaveBeenCalledWith({
      where: { id: "user-1" },
      data: {
        defaultLibraryView: {
          ...DEFAULT_LIBRARY_VIEW,
          status: "PLAYING",
          groupBy: "year_played",
          viewMode: "list",
          favoritesOnly: true,
        },
      },
    })
  })

  it("clears defaultLibraryView in DB when reset to factory defaults", async () => {
    prismaMock.user.update.mockResolvedValue({ id: "user-1" })
    const res = await saveDefaultLibraryView(DEFAULT_LIBRARY_VIEW)

    expect(res.success).toBe(true)
    expect(res.data).toEqual(DEFAULT_LIBRARY_VIEW)
    expect(prismaMock.user.update).toHaveBeenCalledTimes(1)
    expect(prismaMock.user.update.mock.calls[0][0].where).toEqual({ id: "user-1" })
  })
})
