'use client'

import { toast } from 'sonner'
import { useEffect } from 'react'
import { useSearchParams } from 'next/navigation'
import UpgradeAlert from '@/components/common/upgrade-alert'
import { InvoiceTable } from '@/components/billing/invoice-table'
import { SubscriptionSection } from '@/components/billing/subscription-section'

export default function BillingPage() {
  const searchParams = useSearchParams()

  useEffect(() => {
    // Handle success/cancel messages from URL parameters
    const success = searchParams.get('success')
    const canceled = searchParams.get('canceled')
    const error = searchParams.get('error')

    if (success === 'true') {
      toast.success('Subscription activated successfully!')
    }

    if (canceled === 'true') {
      toast.info('Payment was cancelled. No charges were made.')
    }

    if (error) {
      toast.error(`Payment failed: ${error}`)
    }
  }, [searchParams])

  return (
    <section className="space-y-6 px-6">
      {/* Informational Banner */}
      <UpgradeAlert />

      {/* Subscription Section */}
      <SubscriptionSection />

      {/* Invoice Table */}
      <InvoiceTable />
    </section>
  )
}
