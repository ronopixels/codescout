import NextAuth, { User } from 'next-auth'
import GoogleProvider from 'next-auth/providers/google'
import GitHubProvider from 'next-auth/providers/github'
import CredentialsProvider from 'next-auth/providers/credentials'

import { prisma } from '@/lib/prisma'
import { PrismaAdapter } from '@auth/prisma-adapter'

export const authConfig = {
  adapter: PrismaAdapter(prisma),
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      authorization: {
        params: {
          prompt: 'consent',
          access_type: 'offline',
          response_type: 'code',
        },
      },
    }),
    GitHubProvider({
      clientId: process.env.GITHUB_CLIENT_ID!,
      clientSecret: process.env.GITHUB_CLIENT_SECRET!,
      authorization: {
        params: {
          scope: 'read:user user:email',
          prompt: 'consent',
          access_type: 'offline',
          response_type: 'code',
        },
      },
    }),
    CredentialsProvider({
      id: 'magic-link',
      name: 'Magic Link',
      credentials: {
        email: { label: 'Email', type: 'email' },
        token: { label: 'Token', type: 'text' },
      },
      async authorize(credentials): Promise<User | null> {
        const email = credentials?.email as string
        const token = credentials?.token as string

        if (!email || !token) {
          return null
        }

        try {
          // Verify the magic link token
          const magicLink = await prisma.magicLink.findFirst({
            where: {
              token,
              email,
              usedAt: null,
              expiresAt: {
                gt: new Date(),
              },
            },
          })

          if (!magicLink) {
            console.log('Magic link not found or already used/expired')
            return null
          }

          // Mark the magic link as used
          await prisma.magicLink.update({
            where: { id: magicLink.id },
            data: { usedAt: new Date() },
          })

          console.log('Magic link marked as used')

          // Find or create user
          let user = await prisma.user.findUnique({
            where: { email },
          })

          if (!user) {
            user = await prisma.user.create({
              data: {
                email,
                name: email.split('@')[0],
              },
            })
            console.log('New user created:', user.id)
          } else {
            console.log('Existing user found:', user.id)
          }

          return {
            id: user.id,
            email: user.email,
            name: user.name || user.email.split('@')[0],
            image: user.image,
          }
        } catch (error) {
          console.error('Magic link authorization error:', error)
          return null
        }
      },
    }),
  ],
  callbacks: {
    async jwt({ token, account, profile, user }: { token: any; account: any; profile: any; user: any }) {
      console.log('JWT callback called:', { hasUser: !!user, hasAccount: !!account, hasProfile: !!profile })

      if (account) {
        token.accessToken = account.access_token
        token.provider = account.provider
      }
      if (user) {
        token.id = user.id
        token.email = user.email
        token.name = user.name
        token.picture = user.image || undefined
        console.log('User data added to JWT token:', { id: user.id, email: user.email })
      }
      return token
    },
    async session({ session, token, user }: { session: any; token: any; user: any }) {
      console.log('Session callback called:', { hasUser: !!user, hasToken: !!token, sessionUser: session?.user })

      // When using JWT sessions, token is available
      if (token) {
        session.user.id = token.id as string
        console.log('Session user ID set from token:', token.id)

        // Note: Organization data should be fetched on the server side via API routes
        // to avoid Prisma running in browser environment
        // The organization data can be added to the session here if needed,
        // but it should be fetched from a server-side API endpoint
      } else if (user) {
        // Fallback for database sessions if needed
        session.user.id = user.id
      }

      return session
    },
    async signIn({ user, account, profile }: { user: any; account: any; profile: any }) {
      if (!user?.email) return false

      try {
        // Check if user already exists with this email
        const existingUser = await prisma.user.findUnique({
          where: { email: user.email },
          include: { accounts: true },
        })

        console.log('Existing user check:', {
          found: !!existingUser,
          userId: existingUser?.id,
          accountCount: existingUser?.accounts?.length,
        })

        // If user exists but with different provider, allow linking
        if (existingUser && account) {
          // Check if this specific account already exists
          const existingAccount = existingUser.accounts.find(
            (acc) => acc.provider === account.provider && acc.providerAccountId === account.providerAccountId,
          )

          console.log('Account linking check:', {
            existingAccountFound: !!existingAccount,
            provider: account.provider,
          })

          // If account doesn't exist, it will be created by the adapter
          return true
        }

        // For new users, we'll redirect them to onboarding
        console.log('Allowing sign in for new user:', user.email)
        return true
      } catch (error) {
        console.error('Sign in error:', error)
        return false
      }
    },
    async redirect({ url, baseUrl }: { url: string; baseUrl: string }) {
      // Ensure baseUrl is defined and valid
      const base = baseUrl || process.env.NEXTAUTH_URL || 'http://localhost:3000'

      // Handle relative URLs
      if (url.startsWith('/')) {
        return `${base}${url}`
      }

      // Handle URLs that already include the base
      if (url.startsWith(base)) {
        return url
      }

      // For absolute URLs, check if they're on the same origin
      try {
        const urlObj = new URL(url, base)
        const baseObj = new URL(base)
        if (urlObj.origin === baseObj.origin) {
          return url
        }
      } catch {
        // If URL parsing fails, redirect to dashboard
      }

      // Default redirect to dashboard
      // Note: The onboarding check will be handled by the useOnboarding hook
      return `${base}/dashboard`
    },
  },
  pages: {
    signIn: '/login',
    error: '/error',
  },
  session: {
    strategy: 'jwt' as const, // Use JWT sessions for better compatibility with magic links
    maxAge: 30 * 24 * 60 * 60, // 30 days
    updateAge: 24 * 60 * 60, // 24 hours
  },
  debug: process.env.NODE_ENV === 'development',
  secret: process.env.NEXTAUTH_SECRET,
  // Allow linking accounts with same email from different providers
  allowDangerousEmailAccountLinking: true,
}

export const { handlers, auth, signIn, signOut } = NextAuth(authConfig as any)
