import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { NextRequest, NextResponse } from 'next/server'
import { cancelStripeSubscription, reactivateStripeSubscription } from '@/lib/stripe'

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await auth()

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { action } = await request.json()
    const subscriptionId = params.id

    if (!['cancel', 'reactivate'].includes(action)) {
      return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
    }

    // Get user's organization and verify subscription ownership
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
                id: subscriptionId,
              },
            },
          },
        },
      },
    })

    if (!member) {
      return NextResponse.json({ error: 'No organization found' }, { status: 404 })
    }

    const subscription = member.organization.subscriptions[0]

    if (!subscription) {
      return NextResponse.json({ error: 'Subscription not found' }, { status: 404 })
    }

    // Check if user has permission to manage billing (owner or admin)
    if (!['owner', 'admin'].includes(member.role)) {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 })
    }

    if (action === 'cancel') {
      // Cancel subscription
      if (subscription.stripeSubscriptionId) {
        await cancelStripeSubscription(subscription.stripeSubscriptionId)
      }

      const updatedSubscription = await prisma.subscription.update({
        where: { id: subscriptionId },
        data: {
          status: 'canceled',
          canceledAt: new Date(),
          cancelAt: subscription.currentPeriodEnd,
        },
      })

      return NextResponse.json({
        success: true,
        subscription: {
          id: updatedSubscription.id,
          status: updatedSubscription.status,
          cancelAt: updatedSubscription.cancelAt,
          canceledAt: updatedSubscription.canceledAt,
        },
      })
    } else if (action === 'reactivate') {
      // Reactivate subscription
      if (subscription.stripeSubscriptionId) {
        await reactivateStripeSubscription(subscription.stripeSubscriptionId)
      }

      const updatedSubscription = await prisma.subscription.update({
        where: { id: subscriptionId },
        data: {
          status: 'active',
          cancelAt: null,
          canceledAt: null,
        },
      })

      return NextResponse.json({
        success: true,
        subscription: {
          id: updatedSubscription.id,
          status: updatedSubscription.status,
          cancelAt: updatedSubscription.cancelAt,
          canceledAt: updatedSubscription.canceledAt,
        },
      })
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
  } catch (error) {
    console.error('Error updating subscription:', error)
    return NextResponse.json({ error: 'Failed to update subscription' }, { status: 500 })
  }
}
