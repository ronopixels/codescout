import Stripe from 'stripe'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { NextRequest, NextResponse } from 'next/server'
import { createStripeCustomer, createStripeSubscription, SUBSCRIPTION_PLANS } from '@/lib/stripe'

export async function POST(request: NextRequest) {
  try {
    const session = await auth()

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { plan, priceId } = await request.json()

    if (!plan || !priceId) {
      return NextResponse.json({ error: 'Plan and priceId are required' }, { status: 400 })
    }

    // Get user's organization
    const member = await prisma.organizationMember.findFirst({
      where: {
        userId: session.user.id,
        status: 'active',
      },
      include: {
        organization: {
          include: {
            subscriptions: {
              where: {
                status: {
                  in: ['active', 'trialing'],
                },
              },
              orderBy: {
                createdAt: 'desc',
              },
              take: 1,
            },
          },
        },
      },
    })

    if (!member) {
      return NextResponse.json({ error: 'No organization found' }, { status: 404 })
    }

    const { organization } = member
    const currentSubscription = organization.subscriptions[0]

    // Check if user has permission to manage billing (owner or admin)
    if (!['owner', 'admin'].includes(member.role)) {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 })
    }

    // If there's already an active subscription, return error
    if (currentSubscription && currentSubscription.status === 'active') {
      return NextResponse.json({ error: 'Organization already has an active subscription' }, { status: 400 })
    }

    let stripeCustomerId = currentSubscription?.stripeCustomerId

    // Create Stripe customer if doesn't exist
    if (!stripeCustomerId) {
      const customer = await createStripeCustomer(session.user.email!, session.user.name || undefined)
      stripeCustomerId = customer.id
    }

    // Create Stripe subscription
    const stripeSubscription: Stripe.Subscription = await createStripeSubscription(stripeCustomerId, priceId)

    // Create or update subscription in database
    const subscription = await prisma.subscription.upsert({
      where: {
        id: currentSubscription?.id || 'new-subscription',
      },
      update: {
        plan,
        status: stripeSubscription.status,
        stripeSubscriptionId: stripeSubscription.id,
        stripeCustomerId,
        currentPeriodStart: new Date((stripeSubscription as any).current_period_start * 1000),
        currentPeriodEnd: new Date((stripeSubscription as any).current_period_end * 1000),
        trialEndsAt: (stripeSubscription as any).trial_end
          ? new Date((stripeSubscription as any).trial_end * 1000)
          : null,
        metadata: {
          stripeSubscription: stripeSubscription.id,
          plan,
          priceId,
        },
      },
      create: {
        organizationId: organization.id,
        plan,
        status: stripeSubscription.status,
        stripeSubscriptionId: stripeSubscription.id,
        stripeCustomerId,
        currentPeriodStart: new Date((stripeSubscription as any).current_period_start * 1000),
        currentPeriodEnd: new Date((stripeSubscription as any).current_period_end * 1000),
        trialEndsAt: (stripeSubscription as any).trial_end
          ? new Date((stripeSubscription as any).trial_end * 1000)
          : null,
        metadata: {
          stripeSubscription: stripeSubscription.id,
          plan,
          priceId,
        },
      },
    })

    // Update organization subscription plan
    await prisma.organization.update({
      where: { id: organization.id },
      data: { subscriptionPlan: plan },
    })

    return NextResponse.json({
      success: true,
      subscription: {
        id: subscription.id,
        plan: subscription.plan,
        status: subscription.status,
        stripeSubscriptionId: subscription.stripeSubscriptionId,
        currentPeriodStart: subscription.currentPeriodStart,
        currentPeriodEnd: subscription.currentPeriodEnd,
        trialEndsAt: subscription.trialEndsAt,
      },
      checkoutUrl: (stripeSubscription as any).latest_invoice?.payment_intent?.client_secret
        ? `/dashboard/billing/payment?client_secret=${(stripeSubscription as any).latest_invoice.payment_intent.client_secret}`
        : null,
    })
  } catch (error) {
    console.error('Error creating subscription:', error)
    return NextResponse.json({ error: 'Failed to create subscription' }, { status: 500 })
  }
}

export async function GET(request: NextRequest) {
  try {
    const session = await auth()

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Get organizationId from query params
    const { searchParams } = new URL(request.url)
    const organizationId = searchParams.get('organizationId')

    if (!organizationId) {
      return NextResponse.json({ error: 'Organization ID is required' }, { status: 400 })
    }

    // Get user's membership in the specific organization
    const member = await prisma.organizationMember.findFirst({
      where: {
        userId: session.user.id,
        organizationId: organizationId,
        status: 'active',
      },
      include: {
        organization: {
          include: {
            subscriptions: {
              where: {
                status: {
                  in: ['active', 'trialing', 'past_due', 'canceled'],
                },
              },
              orderBy: {
                createdAt: 'desc',
              },
            },
          },
        },
      },
    })

    if (!member) {
      // User is not a member of this organization or organization doesn't exist
      console.log('🔍 User is not a member of organization:', organizationId)
      return NextResponse.json(
        {
          error: 'User is not a member of this organization',
        },
        { status: 403 },
      )
    }

    const { organization } = member
    const currentSubscription = organization.subscriptions[0]

    return NextResponse.json({
      subscription: currentSubscription
        ? {
            id: currentSubscription.id,
            plan: currentSubscription.plan,
            status: currentSubscription.status,
            currentPeriodStart: currentSubscription.currentPeriodStart,
            currentPeriodEnd: currentSubscription.currentPeriodEnd,
            trialEndsAt: currentSubscription.trialEndsAt,
            cancelAt: currentSubscription.cancelAt,
            canceledAt: currentSubscription.canceledAt,
            stripeSubscriptionId: currentSubscription.stripeSubscriptionId,
            stripeCustomerId: currentSubscription.stripeCustomerId,
            metadata: currentSubscription.metadata,
          }
        : null,
      plans: SUBSCRIPTION_PLANS,
    })
  } catch (error) {
    console.error('Error fetching subscription:', error)
    return NextResponse.json({ error: 'Failed to fetch subscription' }, { status: 500 })
  }
}
