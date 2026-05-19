'use client'

import { toast } from 'sonner'
import { isValidEmail } from '@/lib/utils'
import { useState, useCallback } from 'react'

interface MagicLinkResponse {
  success?: boolean
  error?: string
  code?: string
  message?: string
}

export const useMagicLink = () => {
  const [isLoading, setIsLoading] = useState(false)

  const sendMagicLink = useCallback(async (email: string) => {
    if (!email || !isValidEmail(email)) {
      toast.error('Please enter a valid email address.')
      return false
    }

    setIsLoading(true)
    const loadingToast = toast.loading('Sending magic link...', { id: 'magic-link' })

    try {
      const response = await fetch('/api/auth/magic-link', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email }),
      })

      const data: MagicLinkResponse = await response.json()

      toast.dismiss(loadingToast)

      if (!response.ok) {
        if (response.status === 404 && data.code === 'USER_NOT_FOUND') {
          toast.error('Account not found', {
            description: 'Please first create an account using GitHub or Google, then you can use magic link.',
            duration: 8000,
          })
        } else {
          toast.error(data.error || 'Failed to send magic link')
        }
        return false
      }

      toast.success('Magic link sent!', {
        description: 'Check your email for the sign-in link.',
        duration: 5000,
      })
      return true
    } catch (error) {
      console.error('Error sending magic link:', error)
      toast.dismiss(loadingToast)
      toast.error('Failed to send magic link. Please try again.')
      return false
    } finally {
      setIsLoading(false)
    }
  }, [])

  return {
    sendMagicLink,
    isLoading,
  }
}
