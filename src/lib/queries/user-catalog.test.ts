import { describe, expect, it, vi } from "vitest"

const prismaMock = vi.hoisted(() => ({
  companion: { findMany: vi.fn() },
}))

vi.mock("@/lib/prisma", () => ({ prisma: prismaMock }))
vi.mock("next/cache", () => ({
  unstable_cache: (callback: () => unknown) => callback,
}))

import { getUserCompanions } from "./user-catalog"

describe("getUserCompanions", () => {
  it("returns only the requested user's companion names ordered by frequency then name", async () => {
    prismaMock.companion.findMany.mockResolvedValue([{ name: "Ana" }, { name: "Bruno" }])
    expect(await getUserCompanions("user-1")).toEqual(["Ana", "Bruno"])
    expect(prismaMock.companion.findMany).toHaveBeenCalledWith({
      where: { userId: "user-1" },
      select: { name: true },
      orderBy: [{ playthroughs: { _count: "desc" } }, { name: "asc" }],
    })
  })
})
