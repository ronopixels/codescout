'use client'

import { CheckCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { useRouter, useSearchParams } from 'next/navigation'
import { LoadingSpinner } from '@/components/common/loading-spinner'

export default function BillingSuccessPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  useEffect(() => {
    const sessionId = searchParams.get('session_id')

    if (!sessionId) {
      setError('No session ID found')
      setLoading(false)
      return
    }

    // Verify the checkout session and update subscription
    verifyCheckoutSession(sessionId)
  }, [searchParams])

  const verifyCheckoutSession = async (sessionId: string) => {
    try {
      console.log('Verifying checkout session:', sessionId)

      const response = await fetch('/api/billing/verify-session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ sessionId }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to verify session')
      }

      const data = await response.json()
      console.log('Session verified:', data)

      setSuccess(true)
      setLoading(false)

      // Redirect to billing page after 3 seconds with success flag
      setTimeout(() => {
        router.push('/dashboard/billing?from=success')
      }, 3000)
    } catch (err) {
      console.error('Verification error:', err)
      setError(err instanceof Error ? err.message : 'Failed to verify session')
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <LoadingSpinner variant="auth" text="Processing your subscription..." size="lg" />
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-red-100">
            <span className="text-2xl text-red-600">✕</span>
          </div>
          <h1 className="mt-4 text-2xl font-bold text-white">Payment Failed</h1>
          <p className="text-text-secondary mt-2">{error}</p>
          <Button
            onClick={() => router.push('/dashboard/billing')}
            variant="outline"
            className="hover:text-text-dark mt-4 hover:bg-white">
            Return to Billing
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="text-center">
        <CheckCircle className="mx-auto h-16 w-16 text-green-500" />
        <h1 className="mt-4 text-2xl font-bold text-white">Payment Successful!</h1>
        <p className="text-text-secondary mt-2">Your Pro subscription has been activated successfully.</p>
        <p className="text-text-tertiary mt-2 text-sm">Redirecting to billing dashboard...</p>
        <Button
          onClick={() => router.push('/dashboard/billing?from=success')}
          variant="outline"
          className="hover:text-text-dark mt-4 hover:bg-white">
          Go to Billing Dashboard
        </Button>
      </div>
    </div>
  )
}
