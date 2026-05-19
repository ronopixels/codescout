'use client'

import { toast } from 'sonner'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { ExternalLink, RefreshCw, Lock } from 'lucide-react'
import { useBillingContext } from '@/contexts/billing-context'
import { useOrganizationContext } from '@/contexts/organization-context'

interface SubscriptionSectionProps {
  className?: string
}

export function SubscriptionSection({ className = '' }: SubscriptionSectionProps) {
  const { currentOrganization } = useOrganizationContext()
  const {
    subscription,
    plans,
    isLoadingBilling: loading,
    billingError: error,
    canManageBilling,
    isTrialing,
    isActive,
    isCanceled,
    currentPlan,
    trialDaysRemaining,
    refreshBilling,
    upgradeSubscription,
    cancelSubscription,
    reactivateSubscription,
    manageBilling,
  } = useBillingContext()

  const [isProcessing, setIsProcessing] = useState(false)

  const handleUpgrade = async (billingPeriod: 'monthly' | 'yearly' = 'monthly') => {
    if (!currentOrganization?.id) {
      toast.error('No organization selected. Please select an organization first.')
      return
    }

    if (!canManageBilling) {
      toast.error('Only organization owners can manage billing')
      return
    }

    if (!plans?.PRO?.priceId) {
      toast.error('Stripe configuration is not set up. Please configure your Stripe environment variables.')
      return
    }

    console.log('🎯 Starting subscription for organization:', {
      organizationId: currentOrganization.id,
      organizationName: currentOrganization.name,
      billingPeriod,
    })

    setIsProcessing(true)
    try {
      const priceId = billingPeriod === 'yearly' ? plans.PRO.yearlyPriceId : plans.PRO.priceId
      await upgradeSubscription(priceId, 'pro')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create checkout session')
    } finally {
      setIsProcessing(false)
    }
  }

  const handleCancel = async () => {
    if (!canManageBilling) {
      toast.error('Only organization owners can manage billing')
      return
    }

    if (
      !confirm(
        'Are you sure you want to cancel your subscription? You will lose access to Pro features at the end of your current billing period.',
      )
    ) {
      return
    }

    setIsProcessing(true)
    try {
      await cancelSubscription()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to cancel subscription')
    } finally {
      setIsProcessing(false)
    }
  }

  const handleReactivate = async () => {
    if (!canManageBilling) {
      toast.error('Only organization owners can manage billing')
      return
    }

    if (
      !confirm('Are you sure you want to reactivate your subscription? Your Pro features will be restored immediately.')
    ) {
      return
    }

    setIsProcessing(true)
    try {
      await reactivateSubscription()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to reactivate subscription')
    } finally {
      setIsProcessing(false)
    }
  }

  const handleManage = async () => {
    if (!canManageBilling) {
      toast.error('Only organization owners can manage billing')
      return
    }

    setIsProcessing(true)
    try {
      await manageBilling()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to open billing portal')
    } finally {
      setIsProcessing(false)
    }
  }

  if (loading) {
    return (
      <section className={`bg-surface-secondary rounded-lg p-6 ${className}`}>
        <div className="flex flex-col items-start gap-y-6">
          <h2 className="text-base font-semibold text-white">Subscription</h2>
          <div className="bg-surface-tertiary h-32 w-full animate-pulse rounded-lg"></div>
        </div>
      </section>
    )
  }

  return (
    <section className={`bg-surface-secondary rounded-lg p-6 ${className}`}>
      <div className="flex flex-col items-start gap-y-6">
        <div className="flex w-full items-center justify-between">
          <h2 className="text-base font-semibold text-white">
            Subscription {currentOrganization && `- ${currentOrganization.name}`}
          </h2>
          <Button
            variant="outline"
            size="sm"
            onClick={refreshBilling}
            disabled={loading}
            className="border-white bg-transparent text-white hover:bg-white hover:text-black">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>

        {error && !loading && (
          <div className="w-full rounded-lg border border-red-500/20 bg-red-500/10 p-4">
            <p className="text-sm text-red-400">{error}</p>
          </div>
        )}

        {/* Subscription Cards */}
        <div className="flex w-full gap-6">
          {/* Current Plan Card */}
          <div className="bg-surface-tertiary flex-1 rounded-lg p-6">
            <div className="flex flex-col gap-y-[22px]">
              <div>
                <h3 className="mb-2 text-base leading-6 font-semibold text-white">
                  {subscription
                    ? currentPlan === 'free'
                      ? 'Free'
                      : currentPlan === 'pro'
                        ? (() => {
                            // Detect billing period from multiple sources
                            const priceId = subscription.metadata?.priceId
                            const interval = subscription.metadata?.interval

                            console.log('🔍 Subscription detection:', {
                              priceId,
                              interval,
                              yearlyPriceId: plans?.PRO?.yearlyPriceId,
                            })

                            // Check multiple ways to detect yearly billing
                            const isYearly =
                              interval === 'year' || // Stripe interval
                              priceId === plans?.PRO?.yearlyPriceId || // Exact match with yearly price
                              (priceId && (priceId.includes('yearly') || priceId.includes('year'))) // Price ID contains "year"

                            return `SecureBot Pro - ${isYearly ? 'Yearly' : 'Monthly'}`
                          })()
                        : currentPlan
                    : 'Free'}
                </h3>
                {isTrialing && trialDaysRemaining > 0 && (
                  <p className="text-sm leading-5 font-normal text-white">{trialDaysRemaining} days remaining</p>
                )}
                {isActive && (
                  <p className="text-sm leading-5 font-normal text-white">
                    {currentPlan === 'free'
                      ? 'Free plan'
                      : (() => {
                          // Show correct pricing based on billing period
                          const priceId = subscription?.metadata?.priceId
                          const interval = subscription?.metadata?.interval

                          // Check multiple ways to detect yearly billing
                          const isYearly =
                            interval === 'year' || // Stripe interval
                            priceId === plans?.PRO?.yearlyPriceId || // Exact match with yearly price
                            (priceId && (priceId.includes('yearly') || priceId.includes('year'))) // Price ID contains "year"

                          return isYearly ? '$200/yearly' : '$20/month'
                        })()}
                  </p>
                )}
                {isCanceled && (
                  <p className="text-sm leading-5 font-normal text-red-400">
                    Cancelled - Access until{' '}
                    {new Date(subscription?.cancelAt || subscription?.currentPeriodEnd || '').toLocaleDateString()}
                  </p>
                )}
                {!subscription && (
                  <p className="text-sm leading-5 font-normal text-white">
                    Free plan - Get started with basic features
                  </p>
                )}
                {!canManageBilling && (
                  <p className="flex items-center gap-1 text-sm leading-5 font-normal text-yellow-400">
                    <Lock className="h-3 w-3" />
                    Only owners can manage billing
                  </p>
                )}
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  className="hover:text-text-dark border-white bg-transparent text-white hover:bg-white">
                  Current plan
                </Button>
                {isActive && canManageBilling && (
                  <>
                    <Button
                      variant="outline"
                      onClick={handleManage}
                      disabled={isProcessing}
                      className="hover:text-text-dark border-white bg-transparent text-white hover:bg-white">
                      Manage billing
                    </Button>
                    <Button
                      variant="outline"
                      onClick={handleCancel}
                      disabled={isProcessing}
                      className="border-red-500 bg-transparent text-red-400 hover:bg-red-500 hover:text-white">
                      Cancel
                    </Button>
                  </>
                )}
                {isCanceled && canManageBilling && (
                  <>
                    <Button
                      variant="outline"
                      onClick={handleReactivate}
                      disabled={isProcessing}
                      className="border-green-500 bg-transparent text-green-400 hover:bg-green-500 hover:text-white">
                      Reactivate
                    </Button>
                    <Button
                      variant="outline"
                      onClick={handleManage}
                      disabled={isProcessing}
                      className="hover:text-text-dark border-white bg-transparent text-white hover:bg-white">
                      Manage billing
                    </Button>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Upgrade Card */}
          {(!subscription || currentPlan === 'free' || isCanceled) && (
            <div className="bg-surface-tertiary flex-1 rounded-lg p-6">
              <div className="flex flex-col gap-y-[22px]">
                <div>
                  <h3 className="mb-2 text-base leading-6 font-semibold text-white">SecureBot Pro</h3>
                  <p className="text-sm leading-5 font-normal text-white">$20/month or $200/year</p>
                  <p className="mt-1 text-xs leading-4 font-normal text-gray-400">Save $40 with yearly billing</p>
                </div>
                <div className="flex gap-2">
                  <Button
                    onClick={() => handleUpgrade('monthly')}
                    disabled={!canManageBilling || isProcessing}
                    className="text-text-dark hover:bg-text-muted flex-1 bg-white">
                    {(() => {
                      if (subscription && isCanceled) {
                        // If cancelled subscription, check if it was monthly
                        const priceId = subscription.metadata?.priceId
                        const interval = subscription.metadata?.interval
                        const wasYearly =
                          interval === 'year' ||
                          priceId === plans?.PRO?.yearlyPriceId ||
                          (priceId && (priceId.includes('yearly') || priceId.includes('year')))

                        // If was yearly, show "Monthly", if was monthly, show "Resubscribe"
                        return wasYearly ? 'Monthly' : 'Resubscribe'
                      }
                      return 'Monthly'
                    })()}
                    <ExternalLink className="h-4 w-4" />
                  </Button>
                  <Button
                    onClick={() => handleUpgrade('yearly')}
                    disabled={!canManageBilling || isProcessing}
                    variant="outline"
                    className="hover:text-text-dark flex-1 border-white bg-transparent text-white hover:bg-white">
                    {(() => {
                      if (subscription && isCanceled) {
                        // If cancelled subscription, check if it was yearly
                        const priceId = subscription.metadata?.priceId
                        const interval = subscription.metadata?.interval
                        const wasYearly =
                          interval === 'year' ||
                          priceId === plans?.PRO?.yearlyPriceId ||
                          (priceId && (priceId.includes('yearly') || priceId.includes('year')))

                        // If was yearly, show "Resubscribe", if was monthly, show "Yearly"
                        return wasYearly ? 'Resubscribe' : 'Yearly'
                      }
                      return 'Yearly'
                    })()}
                    <ExternalLink className="h-4 w-4" />
                  </Button>
                </div>
                {!canManageBilling && (
                  <p className="flex items-center gap-1 text-xs leading-4 font-normal text-yellow-400">
                    <Lock className="h-3 w-3" />
                    Only owners can purchase
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
