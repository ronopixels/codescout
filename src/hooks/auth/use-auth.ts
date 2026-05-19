'use client'

import { useSession, signOut } from 'next-auth/react'

export const useAuth = () => {
  const { data: session, status } = useSession()

  const logout = () => {
    signOut({ callbackUrl: '/login' })
  }

  return {
    session,
    status,
    logout,
  }
}
