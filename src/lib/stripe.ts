import Stripe from 'stripe'

if (!process.env.STRIPE_SECRET_KEY) {
  throw new Error('STRIPE_SECRET_KEY is not set')
}

export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
  apiVersion: '2025-07-30.basil',
  typescript: true,
})

// SecureBot Pro - Stripe product and price IDs from your Stripe dashboard
export const STRIPE_PRODUCTS = {
  SECUREBOT_PRO: process.env.SECUREBOT_PRO_PRODUCT_ID, // Replace with actual product ID
} as const

export const STRIPE_PRICES = {
  SECUREBOT_PRO_MONTHLY: process.env.SECUREBOT_PRO_MONTH_PRICE_ID, // $20.00 USD monthly
  SECUREBOT_PRO_YEARLY: process.env.SECUREBOT_PRO_YEAR_PRICE_ID, // $200.00 USD yearly
} as const

export const SUBSCRIPTION_PLANS = {
  FREE: {
    name: 'Free',
    price: 0,
    features: ['Up to 5 repositories', 'Basic security scanning', 'Community support', '14-day trial'],
    limits: {
      repositories: 5,
      scansPerMonth: 100,
      teamMembers: 3,
    },
  },
  PRO: {
    name: 'SecureBot Pro',
    price: 20,
    priceId: STRIPE_PRICES.SECUREBOT_PRO_MONTHLY,
    yearlyPriceId: STRIPE_PRICES.SECUREBOT_PRO_YEARLY,
    yearlyPrice: 200,
    features: [
      'Advanced security scanning for development teams',
      'Unlimited repositories',
      'Real-time vulnerability detection',
      'Priority support',
      'Team collaboration tools',
      'Custom security rules',
      'Detailed reporting & analytics',
    ],
    limits: {
      repositories: -1, // unlimited
      scansPerMonth: -1, // unlimited
      teamMembers: -1, // unlimited
    },
  },
} as const

export async function createStripeCustomer(email: string, name?: string) {
  return await stripe.customers.create({
    email,
    name,
    metadata: {
      source: 'codescout',
    },
  })
}

export async function createStripeSubscription(customerId: string, priceId: string, trialDays?: number) {
  const subscriptionData: Stripe.SubscriptionCreateParams = {
    customer: customerId,
    items: [{ price: priceId }],
    payment_behavior: 'default_incomplete',
    payment_settings: { save_default_payment_method: 'on_subscription' },
    expand: ['latest_invoice.payment_intent'],
  }

  if (trialDays) {
    subscriptionData.trial_period_days = trialDays
  }

  return await stripe.subscriptions.create(subscriptionData)
}

export async function cancelStripeSubscription(subscriptionId: string) {
  return await stripe.subscriptions.update(subscriptionId, {
    cancel_at_period_end: true,
  })
}

export async function reactivateStripeSubscription(subscriptionId: string) {
  return await stripe.subscriptions.update(subscriptionId, {
    cancel_at_period_end: false,
  })
}

export async function getStripeSubscription(subscriptionId: string) {
  return await stripe.subscriptions.retrieve(subscriptionId, {
    expand: ['customer', 'latest_invoice'],
  })
}

export async function createStripeCheckoutSession(
  customerId: string,
  priceId: string,
  successUrl: string,
  cancelUrl: string,
  organizationId?: string,
) {
  return await stripe.checkout.sessions.create({
    customer: customerId,
    payment_method_types: ['card'],
    line_items: [
      {
        price: priceId,
        quantity: 1,
      },
    ],
    mode: 'subscription',
    success_url: successUrl,
    cancel_url: cancelUrl,
    allow_promotion_codes: true,
    metadata: {
      organizationId: organizationId || '',
      source: 'codescout_app',
    },
  })
}

export async function createStripeBillingPortalSession(customerId: string, returnUrl: string) {
  return await stripe.billingPortal.sessions.create({
    customer: customerId,
    return_url: returnUrl,
  })
}
