'use client'

import { toast } from 'sonner'
import { useCallback } from 'react'
import { signIn } from 'next-auth/react'
import { useSearchParams } from 'next/navigation'

export const useOAuthLogin = () => {
  const searchParams = useSearchParams()
  const callbackUrl = searchParams.get('callbackUrl') || '/dashboard'

  const handleGoogleLogin = useCallback(() => {
    toast.loading('Redirecting to Google...', { id: 'google-login' })
    signIn('google', { callbackUrl }).catch(() => {
      toast.dismiss('google-login')
      toast.error('Failed to initiate Google login. Please try again.')
    })
  }, [callbackUrl])

  const handleGitHubLogin = useCallback(() => {
    toast.loading('Redirecting to GitHub...', { id: 'github-login' })
    signIn('github', { callbackUrl }).catch(() => {
      toast.dismiss('github-login')
      toast.error('Failed to initiate GitHub login. Please try again.')
    })
  }, [callbackUrl])

  return {
    handleGoogleLogin,
    handleGitHubLogin,
    callbackUrl,
  }
}
