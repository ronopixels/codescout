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

    const { sessionId } = await request.json()

    if (!sessionId) {
      return NextResponse.json({ error: 'Session ID is required' }, { status: 400 })
    }

    console.log('Verifying checkout session:', sessionId)

    // Retrieve the checkout session from Stripe
    const checkoutSession = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ['subscription', 'customer', 'line_items'],
    })

    console.log('Checkout session retrieved:', {
      id: checkoutSession.id,
      status: checkoutSession.status,
      paymentStatus: checkoutSession.payment_status,
      subscriptionId: (checkoutSession.subscription as any)?.id,
      customerId: (checkoutSession.customer as any)?.id,
      metadata: checkoutSession.metadata,
    })

    if (checkoutSession.status !== 'complete') {
      return NextResponse.json(
        {
          error: 'Checkout session is not complete',
        },
        { status: 400 },
      )
    }

    if (checkoutSession.payment_status !== 'paid') {
      return NextResponse.json(
        {
          error: 'Payment was not successful',
        },
        { status: 400 },
      )
    }

    // Get organization ID from Stripe checkout session metadata
    const organizationIdFromStripe = checkoutSession.metadata?.organizationId

    if (!organizationIdFromStripe) {
      return NextResponse.json(
        {
          error: 'Organization ID not found in checkout session metadata',
        },
        { status: 400 },
      )
    }

    console.log('🏢 Organization ID from Stripe metadata:', organizationIdFromStripe)

    // Get user's membership in the specific organization that made the payment
    const member = await prisma.organizationMember.findFirst({
      where: {
        userId: session.user.id,
        organizationId: organizationIdFromStripe,
        status: 'active',
      },
      include: {
        organization: true,
      },
    })

    if (!member) {
      return NextResponse.json(
        {
          error: `User is not a member of organization ${organizationIdFromStripe}`,
        },
        { status: 403 },
      )
    }

    const { organization } = member

    // Get subscription details from Stripe
    const stripeSubscription = checkoutSession.subscription as any
    const stripeCustomer = checkoutSession.customer as any

    // Defensive date handling
    const periodStart = stripeSubscription.current_period_start
      ? new Date(stripeSubscription.current_period_start * 1000)
      : null
    const periodEnd = stripeSubscription.current_period_end
      ? new Date(stripeSubscription.current_period_end * 1000)
      : null

    if (!stripeSubscription) {
      return NextResponse.json(
        {
          error: 'No subscription found in checkout session',
        },
        { status: 400 },
      )
    }

    console.log('Stripe subscription details:', {
      id: stripeSubscription.id,
      status: stripeSubscription.status,
      plan: stripeSubscription.items?.data?.[0]?.price?.metadata?.plan || 'pro',
      hasLatestInvoice: !!stripeSubscription.latest_invoice,
      latestInvoiceId: stripeSubscription.latest_invoice?.id,
    })

    // Log invoice details if available
    if (stripeSubscription.latest_invoice) {
      const invoice = stripeSubscription.latest_invoice as any
      console.log('Invoice details:', {
        id: invoice.id,
        amount: invoice.amount_paid,
        currency: invoice.currency,
        status: invoice.status,
        dueDate: invoice.due_date,
        number: invoice.number,
        hasLines: !!invoice.lines?.data,
        linesCount: invoice.lines?.data?.length || 0,
      })
    }

    // Determine the plan from the subscription
    const plan = stripeSubscription.items?.data?.[0]?.price?.metadata?.plan || 'pro'

    // Extract priceId from the subscription line items
    const priceId = stripeSubscription.items?.data?.[0]?.price?.id

    console.log('💰 Subscription pricing details:', {
      plan,
      priceId,
      interval: stripeSubscription.items?.data?.[0]?.price?.recurring?.interval,
      amount: stripeSubscription.items?.data?.[0]?.price?.unit_amount,
    })

    console.log('💾 Creating/updating subscription for organization:', {
      organizationId: organization.id,
      organizationName: organization.name,
      stripeSubscriptionId: stripeSubscription.id,
    })

    // Update or create subscription in database
    const subscription = await prisma.subscription.upsert({
      where: {
        stripeSubscriptionId: stripeSubscription.id,
      },
      update: {
        status: stripeSubscription.status,
        currentPeriodStart: periodStart,
        currentPeriodEnd: periodEnd,
        stripeCustomerId: stripeCustomer?.id,
        // Clear cancellation fields when resubscribing
        canceledAt: null,
        cancelAt: null,
        metadata: {
          ...stripeSubscription.metadata,
          priceId: priceId, // ✅ Store the actual priceId
          plan: plan,
          interval: stripeSubscription.items?.data?.[0]?.price?.recurring?.interval,
          verifiedAt: new Date().toISOString(),
        },
      },
      create: {
        organizationId: organization.id,
        plan: plan,
        status: stripeSubscription.status,
        stripeSubscriptionId: stripeSubscription.id,
        stripeCustomerId: stripeCustomer?.id,
        currentPeriodStart: periodStart,
        currentPeriodEnd: periodEnd,
        metadata: {
          ...stripeSubscription.metadata,
          priceId: priceId, // ✅ Store the actual priceId
          plan: plan,
          interval: stripeSubscription.items?.data?.[0]?.price?.recurring?.interval,
          verifiedAt: new Date().toISOString(),
          source: 'checkout_session',
        },
      },
    })

    // Update organization subscription plan
    await prisma.organization.update({
      where: { id: organization.id },
      data: { subscriptionPlan: plan },
    })

    // Create invoice record if there's an invoice
    if (stripeSubscription.latest_invoice) {
      const invoice = stripeSubscription.latest_invoice as any

      console.log('Creating invoice record:', {
        invoiceId: invoice.id,
        amount: invoice.amount_paid,
        currency: invoice.currency,
        status: invoice.status,
        dueDate: invoice.due_date,
        number: invoice.number,
      })

      // Safely handle the due date
      let dueDate = null
      if (invoice.due_date && invoice.due_date !== null && !isNaN(invoice.due_date)) {
        dueDate = new Date(invoice.due_date * 1000)
      }

      try {
        await prisma.invoice.upsert({
          where: {
            stripeInvoiceId: invoice.id,
          },
          update: {
            status: invoice.status || 'draft',
            paidAt: invoice.status === 'paid' ? new Date() : null,
          },
          create: {
            organizationId: organization.id,
            subscriptionId: subscription.id,
            invoiceNumber: invoice.number || null,
            amountCents: invoice.amount_paid || 0,
            currency: invoice.currency || 'usd',
            status: invoice.status || 'draft',
            dueDate: dueDate,
            paidAt: invoice.status === 'paid' ? new Date() : null,
            stripeInvoiceId: invoice.id,
            lineItems: invoice.lines?.data || [],
          },
        })

        console.log('Invoice record created successfully')
      } catch (invoiceError) {
        console.error('Error creating invoice record:', invoiceError)
        // Don't fail the entire request if invoice creation fails
        console.log('Continuing without invoice record...')
      }
    } else {
      console.log('No invoice found in subscription')
    }

    console.log('Subscription updated successfully:', {
      subscriptionId: subscription.id,
      plan: subscription.plan,
      status: subscription.status,
    })

    return NextResponse.json({
      success: true,
      subscription: {
        id: subscription.id,
        plan: subscription.plan,
        status: subscription.status,
        currentPeriodStart: subscription.currentPeriodStart,
        currentPeriodEnd: subscription.currentPeriodEnd,
      },
      message: 'Subscription activated successfully',
    })
  } catch (error) {
    console.error('Error verifying checkout session:', error)
    return NextResponse.json(
      {
        error: 'Failed to verify checkout session',
      },
      { status: 500 },
    )
  }
}
