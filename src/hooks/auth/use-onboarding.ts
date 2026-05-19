'use client'

import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

export const useOnboarding = () => {
  const { data: session, status } = useSession()
  const router = useRouter()
  const [isChecking, setIsChecking] = useState(false)
  const [needsOnboarding, setNeedsOnboarding] = useState<boolean | null>(null)

  useEffect(() => {
    const checkOnboardingStatus = async () => {
      if (status === 'loading' || !session?.user) return

      setIsChecking(true)
      try {
        const response = await fetch('/api/auth/check-onboarding')
        if (response.ok) {
          const data = await response.json()
          setNeedsOnboarding(data.needsOnboarding)

          // If user needs onboarding and we're not already on the onboarding page
          if (data.needsOnboarding && window.location.pathname !== '/ready-to-go-2') {
            router.push('/ready-to-go-2')
          }
          // If user doesn't need onboarding and we're on the onboarding page
          else if (!data.needsOnboarding && window.location.pathname === '/ready-to-go-2') {
            router.push('/dashboard')
          }
        }
      } catch (error) {
        console.error('Error checking onboarding status:', error)
      } finally {
        setIsChecking(false)
      }
    }

    checkOnboardingStatus()
  }, [session, status, router])

  return {
    needsOnboarding,
    isChecking,
    status,
  }
}
