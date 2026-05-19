'use client'

import { XCircle } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'

export default function BillingCancelPage() {
  const router = useRouter()

  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="text-center">
        <XCircle className="mx-auto h-16 w-16 text-red-500" />
        <h1 className="mt-4 text-2xl font-bold text-white">Payment Cancelled</h1>
        <p className="text-text-secondary mt-2">Your payment was cancelled. No charges were made.</p>
        <p className="text-text-tertiary mt-2 text-sm">You can try again anytime from your billing dashboard.</p>
        <div className="mt-6 space-x-4">
          <Button
            onClick={() => router.push('/dashboard/billing')}
            variant="outline"
            className="hover:text-text-dark hover:bg-white">
            Return to Billing
          </Button>
          <Button onClick={() => router.push('/dashboard')}>Go to Dashboard</Button>
        </div>
      </div>
    </div>
  )
}
