'use client'

import { useMemo } from 'react'

interface User {
  name?: string | null
  email?: string | null
  image?: string | null
}

export const useUserProfile = (user: User | undefined) => {
  const displayName = useMemo(() => {
    if (!user) return 'User'
    return user.name || user.email?.split('@')[0] || 'User'
  }, [user?.name, user?.email])

  const displayEmail = useMemo(() => {
    return user?.email || ''
  }, [user?.email])

  const userAvatarProps = useMemo(
    () => ({
      name: user?.name,
      email: user?.email,
      image: user?.image,
    }),
    [user?.name, user?.email, user?.image],
  )

  return {
    displayName,
    displayEmail,
    userAvatarProps,
  }
}
