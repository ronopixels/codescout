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

    // Get user's membership in the specific organization and cancelled subscription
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
                status: 'canceled',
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
      return NextResponse.json({ error: 'No cancelled subscription found' }, { status: 404 })
    }

    if (!subscription.stripeSubscriptionId) {
      return NextResponse.json({ error: 'No Stripe subscription ID found' }, { status: 400 })
    }

    // Reactivate the subscription in Stripe
    const stripeSubscription = await stripe.subscriptions.update(subscription.stripeSubscriptionId, {
      cancel_at_period_end: false,
    })

    // Update the subscription in our database
    await prisma.subscription.update({
      where: { id: subscription.id },
      data: {
        status: 'active',
        canceledAt: null,
        cancelAt: null,
      },
    })

    console.log('Subscription reactivated:', subscription.id)

    return NextResponse.json({
      success: true,
      message: 'Subscription reactivated successfully',
      subscription: {
        id: subscription.id,
        status: 'active',
        currentPeriodEnd: subscription.currentPeriodEnd,
      },
    })
  } catch (error) {
    console.error('Error reactivating subscription:', error)
    return NextResponse.json(
      {
        error: 'Failed to reactivate subscription',
      },
      { status: 500 },
    )
  }
}
