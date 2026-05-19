import 'next-auth'

declare module 'next-auth' {
  interface Session {
    accessToken?: string
    user: {
      id: string
      email: string
      name: string
      image?: string | null
      provider?: string
      linkedProviders?: string[]
      organizationId?: string
      organizationRole?: string
    }
  }

  interface User {
    id: string
    email: string
    name: string
    image?: string | null
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    id: string
    accessToken?: string
    provider?: string
    email?: string
    name?: string
    picture?: string
  }
}
