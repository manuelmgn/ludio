import { beforeEach, describe, expect, it, vi } from "vitest"

const prismaMock = vi.hoisted(() => ({
  user: {
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    update: vi.fn(),
  },
}))

const bcryptMock = vi.hoisted(() => ({
  compare: vi.fn(),
  hash: vi.fn(),
}))

const rateLimitMock = vi.hoisted(() => vi.fn())
const unstableUpdateMock = vi.hoisted(() => vi.fn())

vi.mock("@/lib/prisma", () => ({
  prisma: prismaMock,
  isPrismaUniqueConstraintError: (error: unknown) =>
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "P2002",
}))
vi.mock("@/lib/auth-user", () => ({
  getAuthenticatedUser: vi.fn(),
}))
vi.mock("@/lib/rate-limit", () => ({
  rateLimit: rateLimitMock,
}))
vi.mock("@/auth", () => ({
  unstable_update: unstableUpdateMock,
}))
vi.mock("bcryptjs", () => ({
  default: bcryptMock,
}))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), updateTag: vi.fn() }))

import { getAuthenticatedUser } from "@/lib/auth-user"
import { getCurrentAccount, updatePassword, updateUsername } from "./account"

const authUserMock = vi.mocked(getAuthenticatedUser)

const mockUser = {
  id: "user-1",
  username: "player_one",
  email: "player@example.com",
  passwordHash: "$2b$10$existinghash",
}

beforeEach(() => {
  vi.clearAllMocks()
  authUserMock.mockResolvedValue(mockUser as never)
  rateLimitMock.mockResolvedValue({ allowed: true, retryAfterSeconds: 0 })
  prismaMock.user.findFirst.mockResolvedValue(null)
  prismaMock.user.findUnique.mockResolvedValue({ passwordHash: "$2b$10$existinghash" })
  prismaMock.user.update.mockResolvedValue({ username: "new_player" })
  bcryptMock.compare.mockResolvedValue(true)
  bcryptMock.hash.mockResolvedValue("$2b$10$newhash")
  unstableUpdateMock.mockResolvedValue(null)
})

describe("getCurrentAccount", () => {
  it("returns username and email without passwordHash", async () => {
    const res = await getCurrentAccount()
    expect(res).toEqual({
      success: true,
      data: { username: "player_one", email: "player@example.com" },
    })
  })

  it("rejects anonymous users", async () => {
    authUserMock.mockResolvedValue(null as never)
    const res = await getCurrentAccount()
    expect(res.success).toBe(false)
    expect(res.errorCode).toBe("UNAUTHENTICATED")
  })
})

describe("updateUsername", () => {
  it("rejects invalid usernames before touching the database", async () => {
    const tooShort = await updateUsername("ab")
    expect(tooShort.success).toBe(false)
    expect(tooShort.errorCode).toBe("USERNAME_INVALID")

    const badChars = await updateUsername("bad user!")
    expect(badChars.success).toBe(false)
    expect(badChars.errorCode).toBe("USERNAME_INVALID")

    expect(prismaMock.user.findFirst).not.toHaveBeenCalled()
  })

  it("rejects anonymous users", async () => {
    authUserMock.mockResolvedValue(null as never)
    const res = await updateUsername("new_player")
    expect(res.success).toBe(false)
    expect(res.errorCode).toBe("UNAUTHENTICATED")
  })

  it("rejects when username is identical to current", async () => {
    const res = await updateUsername("player_one")
    expect(res.success).toBe(false)
    expect(res.errorCode).toBe("USERNAME_UNCHANGED")
    expect(prismaMock.user.update).not.toHaveBeenCalled()
  })

  it("allows changing casing of own username", async () => {
    prismaMock.user.update.mockResolvedValue({ username: "Player_One" })
    const res = await updateUsername("Player_One")
    expect(res.success).toBe(true)
    expect(res.data?.username).toBe("Player_One")
  })

  it("rejects when username is taken by another user", async () => {
    prismaMock.user.findFirst.mockResolvedValue({ id: "user-2" })
    const res = await updateUsername("taken_name")
    expect(res.success).toBe(false)
    expect(res.errorCode).toBe("USERNAME_TAKEN")
    expect(prismaMock.user.update).not.toHaveBeenCalled()
  })

  it("respects rate limiting", async () => {
    rateLimitMock.mockResolvedValue({ allowed: false, retryAfterSeconds: 42 })
    const res = await updateUsername("new_player")
    expect(res.success).toBe(false)
    expect(res.errorCode).toBe("RATE_LIMITED")
    expect(res.retryAfterSeconds).toBe(42)
  })

  it("updates username and refreshes session token", async () => {
    const res = await updateUsername("  new_player  ")
    expect(res).toEqual({
      success: true,
      data: { username: "new_player" },
    })
    expect(prismaMock.user.update).toHaveBeenCalledWith({
      where: { id: "user-1" },
      data: { username: "new_player" },
      select: { username: true },
    })
    expect(unstableUpdateMock).toHaveBeenCalledWith({
      user: { name: "new_player" },
    })
  })

  it("handles concurrent P2002 unique constraint violation", async () => {
    prismaMock.user.update.mockRejectedValue({ code: "P2002" })
    const res = await updateUsername("race_name")
    expect(res.success).toBe(false)
    expect(res.errorCode).toBe("USERNAME_TAKEN")
  })
})

describe("updatePassword", () => {
  const validPayload = {
    currentPassword: "old-password-123",
    newPassword: "new-password-456",
    confirmPassword: "new-password-456",
  }

  it("validates required fields, length, confirmation, and difference", async () => {
    const missing = await updatePassword({
      currentPassword: "",
      newPassword: "new-password-456",
      confirmPassword: "new-password-456",
    })
    expect(missing.errorCode).toBe("PASSWORD_REQUIRED")

    const tooShort = await updatePassword({
      currentPassword: "old-password-123",
      newPassword: "short",
      confirmPassword: "short",
    })
    expect(tooShort.errorCode).toBe("PASSWORD_TOO_SHORT")

    const tooLong = await updatePassword({
      currentPassword: "old-password-123",
      newPassword: "a".repeat(73),
      confirmPassword: "a".repeat(73),
    })
    expect(tooLong.errorCode).toBe("PASSWORD_TOO_LONG")

    const mismatch = await updatePassword({
      currentPassword: "old-password-123",
      newPassword: "new-password-456",
      confirmPassword: "different-password",
    })
    expect(mismatch.errorCode).toBe("PASSWORD_MISMATCH")

    const same = await updatePassword({
      currentPassword: "same-password-123",
      newPassword: "same-password-123",
      confirmPassword: "same-password-123",
    })
    expect(same.errorCode).toBe("PASSWORD_SAME")

    expect(bcryptMock.compare).not.toHaveBeenCalled()
  })

  it("rejects anonymous users", async () => {
    authUserMock.mockResolvedValue(null as never)
    const res = await updatePassword(validPayload)
    expect(res.success).toBe(false)
    expect(res.errorCode).toBe("UNAUTHENTICATED")
  })

  it("rejects when current password does not match", async () => {
    bcryptMock.compare.mockResolvedValue(false)
    const res = await updatePassword(validPayload)
    expect(res.success).toBe(false)
    expect(res.errorCode).toBe("CURRENT_PASSWORD_INVALID")
    expect(prismaMock.user.update).not.toHaveBeenCalled()
  })

  it("respects rate limiting", async () => {
    rateLimitMock.mockResolvedValue({ allowed: false, retryAfterSeconds: 30 })
    const res = await updatePassword(validPayload)
    expect(res.success).toBe(false)
    expect(res.errorCode).toBe("RATE_LIMITED")
    expect(bcryptMock.compare).not.toHaveBeenCalled()
  })

  it("hashes and updates password when valid", async () => {
    const res = await updatePassword(validPayload)
    expect(res.success).toBe(true)
    expect(bcryptMock.compare).toHaveBeenCalledWith(
      "old-password-123",
      "$2b$10$existinghash"
    )
    expect(bcryptMock.hash).toHaveBeenCalledWith("new-password-456", 10)
    expect(prismaMock.user.update).toHaveBeenCalledWith({
      where: { id: "user-1" },
      data: { passwordHash: "$2b$10$newhash" },
    })
  })
})
