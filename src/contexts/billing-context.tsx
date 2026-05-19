'use client'

import { toast } from 'sonner'
import { useSession } from 'next-auth/react'
import { useOrganizationContext } from './organization-context'
import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react'

interface Subscription {
  id: string
  plan: string
  status: string
  currentPeriodStart: string
  currentPeriodEnd: string
  trialEndsAt: string | null
  canceledAt: string | null
  cancelAt: string | null
  stripeSubscriptionId: string | null
  stripeCustomerId: string | null
  metadata?: {
    priceId?: string
    [key: string]: any
  }
}

interface Invoice {
  id: string
  invoiceNumber: string
  amountCents: number
  currency: string
  status: string
  dueDate: string
  paidAt: string | null
  createdAt: string
  stripeInvoiceId: string
}

interface SubscriptionPlan {
  name: string
  price: number
  priceId?: string
  yearlyPriceId?: string
  yearlyPrice?: number
  features: string[]
  limits: {
    repositories: number
    scansPerMonth: number
    teamMembers: number
  }
}

interface SubscriptionPlans {
  FREE: SubscriptionPlan
  PRO: SubscriptionPlan & { priceId: string; yearlyPriceId: string }
  ENTERPRISE: SubscriptionPlan & { priceId: string }
}

interface BillingContextType {
  // Subscription state
  subscription: Subscription | null
  invoices: Invoice[]
  plans: SubscriptionPlans | null
  isLoadingBilling: boolean
  billingError: string | null

  // User permissions
  canManageBilling: boolean

  // Actions
  refreshBilling: () => Promise<void>
  upgradeSubscription: (priceId: string, plan: string) => Promise<void>
  cancelSubscription: () => Promise<void>
  reactivateSubscription: () => Promise<void>
  manageBilling: () => Promise<void>

  // Computed properties
  isTrialing: boolean
  isActive: boolean
  isCanceled: boolean
  isPro: boolean
  isEnterprise: boolean
  currentPlan: string
  trialDaysRemaining: number
}

const BillingContext = createContext<BillingContextType | undefined>(undefined)

interface BillingProviderProps {
  children: ReactNode
}

export function BillingProvider({ children }: BillingProviderProps) {
  const { data: session } = useSession()
  const { currentOrganization } = useOrganizationContext()

  // Billing state
  const [subscription, setSubscription] = useState<Subscription | null>(null)
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [plans, setPlans] = useState<SubscriptionPlans | null>(null)
  const [isLoadingBilling, setIsLoadingBilling] = useState(false)
  const [billingError, setBillingError] = useState<string | null>(null)

  // Track the current organization ID to refetch billing data when org changes
  const [lastOrganizationId, setLastOrganizationId] = useState<string | null>(null)

  // Check if current user can manage billing (only owners can pay bills)
  const canManageBilling = currentOrganization?.role === 'owner'

  // Computed properties (define before callbacks that use them)
  const isTrialing = subscription?.status === 'trialing'
  const isActive = subscription?.status === 'active'
  const isCanceled = subscription?.status === 'canceled'
  const isPro = subscription?.plan === 'pro'
  const isEnterprise = subscription?.plan === 'enterprise'
  const currentPlan = subscription?.plan || 'free'

  const trialDaysRemaining = React.useMemo(() => {
    if (!subscription?.trialEndsAt) return 0
    const trialEnd = new Date(subscription.trialEndsAt)
    const now = new Date()
    const diffTime = trialEnd.getTime() - now.getTime()
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
    return Math.max(0, diffDays)
  }, [subscription?.trialEndsAt])

  // Fetch billing data for current organization
  const fetchBilling = useCallback(async () => {
    if (!session || !currentOrganization?.id) {
      setSubscription(null)
      setInvoices([])
      setPlans(null)
      return
    }

    // Prevent multiple simultaneous requests
    if (isLoadingBilling) {
      console.log('🔄 Billing data already loading, skipping request')
      return
    }

    setIsLoadingBilling(true)
    setBillingError(null)

    try {
      console.log('🔍 Fetching billing data for organization:', currentOrganization.id)

      // Fetch subscription data for current organization
      const subscriptionResponse = await fetch(`/api/billing/subscriptions?organizationId=${currentOrganization.id}`)
      if (!subscriptionResponse.ok) {
        throw new Error('Failed to fetch subscription data')
      }

      const subscriptionData = await subscriptionResponse.json()
      console.log('📊 Received subscription data:', subscriptionData)

      setSubscription(subscriptionData.subscription)
      setPlans(subscriptionData.plans)

      // Fetch billing overview (includes invoices) for current organization
      const billingResponse = await fetch(`/api/billing?organizationId=${currentOrganization.id}`)
      if (billingResponse.ok) {
        const billingData = await billingResponse.json()
        console.log('📊 Received billing data:', billingData)
        setInvoices(billingData.invoices || [])
      }
    } catch (err) {
      console.error('fetchBilling: Error:', err)
      setBillingError(err instanceof Error ? err.message : 'Failed to fetch billing data')
    } finally {
      setIsLoadingBilling(false)
    }
  }, [session, currentOrganization?.id, isLoadingBilling])

  // Fetch billing data when organization changes
  useEffect(() => {
    if (currentOrganization?.id !== lastOrganizationId) {
      console.log('🔄 Organization changed for billing from', lastOrganizationId, 'to', currentOrganization?.id)

      // Clear previous billing data immediately
      setSubscription(null)
      setInvoices([])
      setBillingError(null)
      setLastOrganizationId(currentOrganization?.id || null)

      // Fetch new billing data
      if (currentOrganization?.id) {
        fetchBilling()
      }
    }
  }, [currentOrganization?.id, lastOrganizationId, fetchBilling])

  // Effect to refresh billing data when URL indicates payment success
  useEffect(() => {
    if (typeof window !== 'undefined' && currentOrganization?.id) {
      const urlParams = new URLSearchParams(window.location.search)
      const fromSuccess = urlParams.get('from') === 'success'

      if (fromSuccess) {
        console.log('🔄 Refreshing billing data after payment success')
        fetchBilling()

        // Clean up URL parameter
        const newUrl = new URL(window.location.href)
        newUrl.searchParams.delete('from')
        window.history.replaceState({}, '', newUrl.toString())
      }
    }
  }, [currentOrganization?.id, fetchBilling])

  // Refresh billing data
  const refreshBilling = useCallback(async () => {
    if (currentOrganization?.id) {
      await fetchBilling()
    }
  }, [currentOrganization?.id, fetchBilling])

  // Upgrade subscription
  const upgradeSubscription = useCallback(
    async (priceId: string, plan: string) => {
      // Ensure we have the latest organization context
      if (!currentOrganization?.id) {
        throw new Error('No organization selected. Please select an organization first.')
      }

      if (!canManageBilling) {
        throw new Error('Only organization owners can manage billing')
      }

      if (!priceId || !plan) {
        throw new Error('Price ID and plan are required')
      }

      // Double-check organization context is properly set
      const organizationId = currentOrganization.id
      const organizationName = currentOrganization.name

      console.log('🔄 Upgrading subscription:', {
        priceId,
        plan,
        organizationId,
        organizationName,
        timestamp: new Date().toISOString(),
      })

      try {
        const requestBody = {
          priceId,
          plan,
          isResubscribe: isCanceled,
          organizationId, // Use the captured organizationId
        }

        console.log('📤 Sending checkout request:', requestBody)

        const response = await fetch('/api/billing/checkout', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(requestBody),
        })

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}))
          throw new Error(errorData.error || `HTTP ${response.status}: ${response.statusText}`)
        }

        const data = await response.json()
        console.log('✅ Checkout session created:', data)

        if (data.checkoutUrl) {
          window.location.href = data.checkoutUrl
        }
      } catch (error) {
        console.error('❌ Upgrade error:', error)
        throw error
      }
    },
    [canManageBilling, isCanceled, currentOrganization?.id],
  )

  // Cancel subscription
  const cancelSubscription = useCallback(async () => {
    if (!canManageBilling) {
      throw new Error('Only organization owners can manage billing')
    }

    try {
      const response = await fetch('/api/billing/cancel', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          organizationId: currentOrganization?.id,
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to cancel subscription')
      }

      toast.success('Subscription cancelled successfully')
      await refreshBilling()
    } catch (error) {
      console.error('❌ Cancel error:', error)
      throw error
    }
  }, [canManageBilling, refreshBilling, currentOrganization?.id])

  // Reactivate subscription
  const reactivateSubscription = useCallback(async () => {
    if (!canManageBilling) {
      throw new Error('Only organization owners can manage billing')
    }

    try {
      const response = await fetch('/api/billing/reactivate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          organizationId: currentOrganization?.id,
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to reactivate subscription')
      }

      toast.success('Subscription reactivated successfully')
      await refreshBilling()
    } catch (error) {
      console.error('❌ Reactivate error:', error)
      throw error
    }
  }, [canManageBilling, refreshBilling, currentOrganization?.id])

  // Manage billing (Stripe portal)
  const manageBilling = useCallback(async () => {
    if (!canManageBilling) {
      throw new Error('Only organization owners can manage billing')
    }

    try {
      const response = await fetch('/api/billing/portal', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          organizationId: currentOrganization?.id,
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to create billing portal session')
      }

      const data = await response.json()
      if (data.portalUrl) {
        window.location.href = data.portalUrl
      }
    } catch (error) {
      console.error('❌ Billing portal error:', error)
      throw error
    }
  }, [canManageBilling, currentOrganization?.id])

  const contextValue: BillingContextType = {
    // Subscription state
    subscription,
    invoices,
    plans,
    isLoadingBilling,
    billingError,

    // User permissions
    canManageBilling,

    // Actions
    refreshBilling,
    upgradeSubscription,
    cancelSubscription,
    reactivateSubscription,
    manageBilling,

    // Computed properties
    isTrialing,
    isActive,
    isCanceled,
    isPro,
    isEnterprise,
    currentPlan,
    trialDaysRemaining,
  }

  return <BillingContext.Provider value={contextValue}>{children}</BillingContext.Provider>
}

// Custom hook to use the billing context
export function useBillingContext() {
  const context = useContext(BillingContext)
  if (context === undefined) {
    throw new Error('useBillingContext must be used within a BillingProvider')
  }
  return context
}
