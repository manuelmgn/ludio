import NextAuth from "next-auth"
import Credentials from "next-auth/providers/credentials"
import { prisma } from "./lib/prisma"
import bcrypt from "bcryptjs"
import { authConfig } from "./auth.config"
import { MAX_PASSWORD_LENGTH } from "./lib/validation"

// Precomputed bcrypt (cost 10) dummy hash used to keep response time constant
// when the user does not exist, without blocking startup with hashSync.
const DUMMY_HASH = "$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy"

export const { handlers, auth, signIn, signOut, unstable_update } = NextAuth({
  ...authConfig,
  // No adapter: credentials + JWT sessions never persist Account/Session rows
  session: { strategy: "jwt" },
  providers: [
    Credentials({
      credentials: {
        username: {},
        password: {},
      },
      authorize: async (credentials) => {
        const rawUsername =
          typeof credentials?.username === "string" ? credentials.username.trim() : ""
        const rawPassword =
          typeof credentials?.password === "string" ? credentials.password : ""

        if (
          !rawUsername ||
          !rawPassword ||
          rawUsername.length > 64 ||
          rawPassword.length > MAX_PASSWORD_LENGTH
        ) {
          return null
        }

        const user = await prisma.user.findFirst({
          where: {
            username: {
              equals: rawUsername,
              mode: "insensitive",
            },
          },
        })

        if (!user || !user.passwordHash) {
          await bcrypt.compare(rawPassword, DUMMY_HASH)
          return null // Do not reveal if user exists
        }

        const isValid = await bcrypt.compare(rawPassword, user.passwordHash)

        if (!isValid) {
          return null // Do not reveal if password is wrong
        }

        return {
          id: user.id,
          email: user.email,
          name: user.username,
        }
      },
    }),
  ],
})
