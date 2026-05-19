'use client'

import Image from 'next/image'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { signIn, useSession } from 'next-auth/react'
import { useEffect, useState, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'

function MagicLinkContent() {
  const [isVerifying, setIsVerifying] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const searchParams = useSearchParams()
  const router = useRouter()
  const { data: session, status } = useSession()

  const token = searchParams.get('token')
  const email = searchParams.get('email')

  useEffect(() => {
    if (!token || !email) {
      setError('Invalid magic link. Please try again.')
      setIsVerifying(false)
      return
    }

    const verifyMagicLink = async () => {
      try {
        // Sign in the user directly with the magic link using NextAuth
        const result = await signIn('magic-link', {
          email,
          token,
          redirect: false,
        })

        if (result?.error) {
          throw new Error(result.error)
        }

        if (result?.ok) {
          toast.success('Successfully signed in!')
          setIsAuthenticated(true)
        } else {
          throw new Error('Authentication failed')
        }
      } catch (error) {
        console.error('Magic link verification error:', error)
        setError(error instanceof Error ? error.message : 'Failed to verify magic link')
      } finally {
        setIsVerifying(false)
      }
    }

    verifyMagicLink()
  }, [token, email])

  // Wait for session to be established before redirecting
  useEffect(() => {
    console.log('Session effect:', { isAuthenticated, status, hasSession: !!session })

    if (isAuthenticated && status === 'authenticated' && session) {
      console.log('Session established, redirecting to dashboard')
      router.push('/dashboard')
    }

    // Add timeout fallback for session establishment
    if (isAuthenticated && status !== 'authenticated') {
      const timeout = setTimeout(() => {
        console.log('Session timeout, forcing redirect to dashboard')
        router.push('/dashboard')
      }, 5000) // 5 second timeout for JWT sessions

      return () => clearTimeout(timeout)
    }
  }, [isAuthenticated, status, session, router])

  // Show loading state while verifying
  if (isVerifying) {
    return (
      <div className="bg-surface-primary flex min-h-screen items-center justify-center p-4">
        <div className="w-full max-w-sm space-y-8 text-center">
          <div className="flex justify-center">
            <Image src="/images/logo/codescout.svg" alt="CodeScout" width={247} height={40} priority />
          </div>
          <div className="space-y-4">
            <div className="inline-block h-8 w-8 animate-spin rounded-full border-b-2 border-white"></div>
            <p className="text-white">Verifying your magic link...</p>
          </div>
        </div>
      </div>
    )
  }

  // Show loading state while waiting for session
  if (isAuthenticated && status === 'loading') {
    return (
      <div className="bg-surface-primary flex min-h-screen items-center justify-center p-4">
        <div className="w-full max-w-sm space-y-8 text-center">
          <div className="flex justify-center">
            <Image src="/images/logo/codescout.svg" alt="CodeScout" width={247} height={40} priority />
          </div>
          <div className="space-y-4">
            <div className="inline-block h-8 w-8 animate-spin rounded-full border-b-2 border-white"></div>
            <p className="text-white">Setting up your session...</p>
          </div>
        </div>
      </div>
    )
  }

  // Show error state
  if (error) {
    return (
      <div className="bg-surface-primary flex min-h-screen items-center justify-center p-4">
        <div className="w-full max-w-sm space-y-8 text-center">
          <div className="flex justify-center">
            <Image src="/images/logo/codescout.svg" alt="CodeScout" width={247} height={40} priority />
          </div>
          <div className="space-y-5">
            <h2 className="text-xl font-semibold text-white">Verification Failed</h2>
            <p className="text-base font-medium text-gray-300">Error: {error}</p>
            <Button
              onClick={() => router.push('/login')}
              className="bg-surface-secondary hover:bg-surface-tertiary rounded-md px-10 py-6 text-white transition-colors">
              Back to Login
            </Button>
          </div>
        </div>
      </div>
    )
  }

  // Show waiting state for session establishment
  if (isAuthenticated && status !== 'authenticated') {
    return (
      <div className="bg-surface-primary flex min-h-screen items-center justify-center p-4">
        <div className="w-full max-w-sm space-y-8 text-center">
          <div className="flex justify-center">
            <Image src="/images/logo/codescout.svg" alt="CodeScout" width={247} height={40} priority />
          </div>
          <div className="space-y-4">
            <div className="inline-block h-8 w-8 animate-spin rounded-full border-b-2 border-white"></div>
            <p className="text-white">Finalizing authentication...</p>
            <p className="text-sm text-gray-400">Status: {status}</p>
          </div>
        </div>
      </div>
    )
  }

  // Fallback loading state
  return (
    <div className="bg-surface-primary flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-sm space-y-8 text-center">
        <div className="flex justify-center">
          <Image src="/images/logo/codescout.svg" alt="CodeScout" width={247} height={40} priority />
        </div>
        <div className="space-y-4">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-b-2 border-white"></div>
          <p className="text-white">Processing...</p>
        </div>
      </div>
    </div>
  )
}

export default function MagicLinkPage() {
  return (
    <Suspense
      fallback={
        <div className="bg-surface-primary flex min-h-screen items-center justify-center p-4">
          <div className="w-full max-w-sm space-y-8 text-center">
            <div className="flex justify-center">
              <Image src="/images/logo/codescout.svg" alt="CodeScout" width={247} height={40} priority />
            </div>
            <div className="space-y-4">
              <div className="inline-block h-8 w-8 animate-spin rounded-full border-b-2 border-white"></div>
              <p className="text-white">Loading...</p>
            </div>
          </div>
        </div>
      }>
      <MagicLinkContent />
    </Suspense>
  )
}
