'use client'

import { toast } from 'sonner'
import { useEffect } from 'react'
import { useSearchParams } from 'next/navigation'

export const useAuthErrors = () => {
  const searchParams = useSearchParams()
  const error = searchParams.get('error')

  useEffect(() => {
    if (error) {
      let errorMessage = 'An error occurred during authentication.'

      switch (error) {
        case 'OAuthAccountNotLinked':
          errorMessage =
            'This email is already associated with another account. Please try signing in with a different method.'
          break
        case 'AccessDenied':
          errorMessage = 'Access denied. Please check your permissions and try again.'
          break
        case 'Verification':
          errorMessage = 'Email verification failed. Please try again.'
          break
        case 'Configuration':
          errorMessage = 'Authentication service configuration error. Please contact support.'
          break
        case 'Callback':
          errorMessage = 'Authentication callback error. Please try again.'
          break
        case 'OAuthCallback':
          errorMessage = 'OAuth provider error. Please try again with a different method.'
          break
        case 'Default':
        default:
          errorMessage = 'Authentication failed. Please try again.'
          break
      }

      toast.error(errorMessage, {
        duration: 6000,
        description: 'If this problem persists, please contact support.',
      })
    }
  }, [error])

  return { error }
}
