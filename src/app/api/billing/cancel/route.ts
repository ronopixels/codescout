import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { stripe } from '@/lib/stripe'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  try {
    const session = await auth()

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { organizationId } = await request.json()

    if (!organizationId) {
      return NextResponse.json({ error: 'Organization ID is required' }, { status: 400 })
    }

    // Get user's membership in the specific organization and active subscription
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
    const subscription = organization.subscriptions[0]

    if (!subscription) {
      return NextResponse.json({ error: 'No active subscription found' }, { status: 404 })
    }

    if (!subscription.stripeSubscriptionId) {
      return NextResponse.json({ error: 'No Stripe subscription ID found' }, { status: 400 })
    }

    // Cancel the subscription in Stripe (at period end)
    const stripeSubscription = (await stripe.subscriptions.update(subscription.stripeSubscriptionId, {
      cancel_at_period_end: true,
    })) as import('stripe').Stripe.Subscription

    // Use the latest current_period_end from the first subscription item (Stripe API v2025-03-31+)
    let cancelAt = null
    if (stripeSubscription.items && stripeSubscription.items.data && stripeSubscription.items.data.length > 0) {
      const item = stripeSubscription.items.data[0]
      if (item.current_period_end) {
        cancelAt = new Date(item.current_period_end * 1000)
      }
    }

    // Update the subscription in our database
    await prisma.subscription.update({
      where: { id: subscription.id },
      data: {
        status: 'canceled',
        canceledAt: new Date(),
        cancelAt: cancelAt,
      },
    })

    console.log('Subscription cancelled:', subscription.id)

    return NextResponse.json({
      success: true,
      message: 'Subscription cancelled successfully',
      subscription: {
        id: subscription.id,
        status: 'canceled',
        cancelAt: cancelAt,
        currentPeriodEnd: subscription.currentPeriodEnd,
      },
    })
  } catch (error) {
    console.error('Error cancelling subscription:', error)
    return NextResponse.json(
      {
        error: 'Failed to cancel subscription',
      },
      { status: 500 },
    )
  }
}
