import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { NextRequest, NextResponse } from 'next/server'
import { createStripeCheckoutSession, createStripeCustomer } from '@/lib/stripe'

export async function POST(request: NextRequest) {
  try {
    console.log('🔍 Checkout route called')

    const session = await auth()
    console.log('Session:', { hasSession: !!session, userId: session?.user?.id })

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { priceId, plan, isResubscribe, organizationId } = await request.json()
    console.log('Request data:', { priceId, plan, isResubscribe, organizationId })

    if (!priceId || !plan || !organizationId) {
      return NextResponse.json({ error: 'PriceId, plan, and organizationId are required' }, { status: 400 })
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
                  in: isResubscribe ? ['active', 'trialing', 'canceled'] : ['active', 'trialing'],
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

    // Check if user has permission to manage billing (owner or admin)
    if (!['owner', 'admin'].includes(member.role)) {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 })
    }

    const { organization } = member
    const currentSubscription = organization.subscriptions[0]

    let stripeCustomerId = currentSubscription?.stripeCustomerId

    // Create Stripe customer if doesn't exist
    if (!stripeCustomerId) {
      const customer = await createStripeCustomer(session.user.email!, session.user.name || undefined)
      stripeCustomerId = customer.id

      // Update subscription with customer ID if it exists
      if (currentSubscription) {
        await prisma.subscription.update({
          where: { id: currentSubscription.id },
          data: { stripeCustomerId: customer.id },
        })
      }
    }

    // Create checkout session
    const baseUrl = process.env.NEXTAUTH_URL || 'http://localhost:3000'
    const successUrl = `${baseUrl}/dashboard/billing/success?session_id={CHECKOUT_SESSION_ID}`
    const cancelUrl = `${baseUrl}/dashboard/billing/cancel`

    console.log('Creating checkout session with:', {
      customerId: stripeCustomerId,
      priceId,
      successUrl,
      cancelUrl,
    })

    const checkoutSession = await createStripeCheckoutSession(
      stripeCustomerId,
      priceId,
      successUrl,
      cancelUrl,
      organizationId,
    )
    console.log('Checkout session created:', { id: checkoutSession.id, url: checkoutSession.url })

    return NextResponse.json({
      success: true,
      checkoutUrl: checkoutSession.url,
      sessionId: checkoutSession.id,
    })
  } catch (error) {
    console.error('Error creating checkout session:', error)

    // Provide more detailed error information
    if (error instanceof Error) {
      if (error.message.includes('STRIPE_SECRET_KEY')) {
        return NextResponse.json(
          {
            error: 'Stripe configuration error: STRIPE_SECRET_KEY is not set',
          },
          { status: 500 },
        )
      }
      if (error.message.includes('No such price')) {
        return NextResponse.json(
          {
            error: 'Invalid price ID. Please check your Stripe configuration.',
          },
          { status: 400 },
        )
      }
      return NextResponse.json(
        {
          error: `Checkout error: ${error.message}`,
        },
        { status: 500 },
      )
    }

    return NextResponse.json(
      {
        error: 'Failed to create checkout session',
      },
      { status: 500 },
    )
  }
}
