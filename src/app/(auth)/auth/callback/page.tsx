'use client'
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { AuthLoadingSpinner } from '@/components/common/loading-spinner'

export default function AuthCallbackPage() {
  const router = useRouter()
  const { data: session, status } = useSession()

  useEffect(() => {
    if (status === 'authenticated') {
      // Redirect to get-started page for first-time setup
      router.push('/get-started')
    } else if (status === 'unauthenticated') {
      // Redirect back to login if authentication failed
      router.push('/login')
    }
  }, [status, router])

  return <AuthLoadingSpinner text="Completing authentication..." />
}
