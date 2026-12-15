import type { NextAuthConfig } from "next-auth"

export const authConfig = {
  pages: {
    signIn: "/login",
  },
  callbacks: {
    authorized({ auth, request: { nextUrl } }) {
      const isLoggedIn = !!auth?.user
      const isPublicPwaRoute =
        nextUrl.pathname === "/offline" ||
        nextUrl.pathname === "/sw.js" ||
        nextUrl.pathname === "/manifest.webmanifest" ||
        nextUrl.pathname.startsWith("/icons/") ||
        nextUrl.pathname.startsWith("/pwa/")

      if (isPublicPwaRoute) {
        return true
      }

      const isAuthPage =
        nextUrl.pathname === "/login" || nextUrl.pathname === "/register"

      if (isAuthPage) {
        if (isLoggedIn) {
          return Response.redirect(new URL("/stats", nextUrl))
        }
        return true
      }

      if (!isLoggedIn) {
        return false // Redirect all unauthenticated requests to /login
      }

      return true
    },
    jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id
        token.name = user.name
        token.email = user.email
      }
      if (trigger === "update" && typeof session?.user?.name === "string" && session.user.name.trim()) {
        token.name = session.user.name.trim()
      }
      return token
    },
    session({ session, token }) {
      if (token && session.user) {
        session.user.id = token.id as string
        session.user.name = token.name as string
        session.user.email = (token.email as string) ?? session.user.email
      }
      return session
    },
  },
  providers: [],
} satisfies NextAuthConfig
