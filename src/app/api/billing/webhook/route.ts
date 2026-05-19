import { stripe } from '@/lib/stripe'
import { prisma } from '@/lib/prisma'
import { headers } from 'next/headers'
import { NextRequest, NextResponse } from 'next/server'

const relevantEvents = new Set([
  'customer.subscription.created',
  'customer.subscription.updated',
  'customer.subscription.deleted',
  'invoice.payment_succeeded',
  'invoice.payment_failed',
])

export async function POST(request: NextRequest) {
  const body = await request.text()
  const signature = (await headers()).get('stripe-signature') as string

  let event

  try {
    event = stripe.webhooks.constructEvent(body, signature, process.env.STRIPE_WEBHOOK_SECRET!)
  } catch (error) {
    console.error('Webhook signature verification failed:', error)
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
  }

  if (relevantEvents.has(event.type)) {
    try {
      switch (event.type) {
        case 'customer.subscription.created':
        case 'customer.subscription.updated':
          await handleSubscriptionChange(event.data.object)
          break
        case 'customer.subscription.deleted':
          await handleSubscriptionDeleted(event.data.object)
          break
        case 'invoice.payment_succeeded':
          await handleInvoicePaymentSucceeded(event.data.object)
          break
        case 'invoice.payment_failed':
          await handleInvoicePaymentFailed(event.data.object)
          break
        default:
          console.warn('Unhandled relevant event:', event.type)
      }
    } catch (error) {
      console.error('Error handling webhook event:', error)
      return NextResponse.json({ error: 'Webhook handler failed' }, { status: 500 })
    }
  }

  return NextResponse.json({ received: true })
}

async function handleSubscriptionChange(subscription: any) {
  const subscriptionId = subscription.id
  const customerId = subscription.customer as string

  console.log('Processing subscription change:', {
    subscriptionId,
    status: subscription.status,
    customerId,
  })

  // Find subscription in database
  let dbSubscription = await prisma.subscription.findFirst({
    where: {
      stripeSubscriptionId: subscriptionId,
    },
    include: {
      organization: true,
    },
  })

  // If subscription doesn't exist, try to find by customer ID
  if (!dbSubscription && customerId) {
    dbSubscription = await prisma.subscription.findFirst({
      where: {
        stripeCustomerId: customerId,
      },
      include: {
        organization: true,
      },
    })
  }

  // Determine the plan from the subscription
  const plan = subscription.items?.data?.[0]?.price?.metadata?.plan || 'pro'

  if (dbSubscription) {
    // Update existing subscription
    const updateData: any = {
      status: subscription.status,
      currentPeriodStart: new Date(subscription.current_period_start * 1000),
      currentPeriodEnd: new Date(subscription.current_period_end * 1000),
      stripeCustomerId: customerId,
      plan: plan,
    }

    if (subscription.trial_end) {
      updateData.trialEndsAt = new Date(subscription.trial_end * 1000)
    }

    if (subscription.cancel_at_period_end) {
      updateData.cancelAt = new Date(subscription.current_period_end * 1000)
    }

    await prisma.subscription.update({
      where: { id: dbSubscription.id },
      data: updateData,
    })

    // Update organization subscription plan
    await prisma.organization.update({
      where: { id: dbSubscription.organizationId },
      data: { subscriptionPlan: plan },
    })

    console.log('Updated existing subscription:', subscriptionId, 'status:', subscription.status)
  } else {
    // Create new subscription if it doesn't exist
    console.log('Creating new subscription from webhook:', subscriptionId)

    // Find organization by customer ID or create a default one
    let organization = await prisma.organization.findFirst({
      where: {
        subscriptions: {
          some: {
            stripeCustomerId: customerId,
          },
        },
      },
    })

    if (organization) {
      const newSubscription = await prisma.subscription.create({
        data: {
          organizationId: organization.id,
          plan: plan,
          status: subscription.status,
          stripeSubscriptionId: subscriptionId,
          stripeCustomerId: customerId,
          currentPeriodStart: new Date(subscription.current_period_start * 1000),
          currentPeriodEnd: new Date(subscription.current_period_end * 1000),
          trialEndsAt: subscription.trial_end ? new Date(subscription.trial_end * 1000) : null,
          metadata: {
            source: 'webhook',
            createdAt: new Date().toISOString(),
          },
        },
      })

      // Update organization subscription plan
      await prisma.organization.update({
        where: { id: organization.id },
        data: { subscriptionPlan: plan },
      })

      console.log('Created new subscription from webhook:', newSubscription.id)
    } else {
      console.warn('No organization found for customer:', customerId)
    }
  }
}

async function handleSubscriptionDeleted(subscription: any) {
  const subscriptionId = subscription.id

  const dbSubscription = await prisma.subscription.findFirst({
    where: {
      stripeSubscriptionId: subscriptionId,
    },
  })

  if (!dbSubscription) {
    console.warn('Subscription not found in database:', subscriptionId)
    return
  }

  // Set cancelAt to current_period_end if available, so UI can show correct access-until date
  let cancelAt = null
  if (subscription.current_period_end) {
    cancelAt = new Date(subscription.current_period_end * 1000)
  }

  await prisma.subscription.update({
    where: { id: dbSubscription.id },
    data: {
      status: 'canceled',
      canceledAt: new Date(),
      cancelAt: cancelAt,
    },
  })

  // Reset organization to free plan
  await prisma.organization.update({
    where: { id: dbSubscription.organizationId },
    data: { subscriptionPlan: 'free' },
  })

  console.log('Subscription canceled:', subscriptionId)
}

async function handleInvoicePaymentSucceeded(invoice: any) {
  const subscriptionId = invoice.subscription as string
  const customerId = invoice.customer as string

  console.log('Processing invoice payment succeeded:', {
    invoiceId: invoice.id,
    subscriptionId,
    customerId,
    amount: invoice.amount_paid,
    status: invoice.status,
  })

  const dbSubscription = await prisma.subscription.findFirst({
    where: {
      stripeSubscriptionId: subscriptionId,
    },
  })

  if (!dbSubscription) {
    console.warn('Subscription not found for invoice:', subscriptionId)
    return
  }

  // Safely handle the due date
  let dueDate = null
  if (invoice.due_date && invoice.due_date !== null && !isNaN(invoice.due_date)) {
    dueDate = new Date(invoice.due_date * 1000)
  }

  // Create or update invoice record
  await prisma.invoice.upsert({
    where: {
      stripeInvoiceId: invoice.id,
    },
    update: {
      status: invoice.status || 'paid',
      paidAt: new Date(),
    },
    create: {
      organizationId: dbSubscription.organizationId,
      subscriptionId: dbSubscription.id,
      invoiceNumber: invoice.number || null,
      amountCents: invoice.amount_paid || 0,
      currency: invoice.currency || 'usd',
      status: invoice.status || 'paid',
      dueDate: dueDate,
      paidAt: new Date(),
      stripeInvoiceId: invoice.id,
      lineItems: invoice.lines?.data || [],
    },
  })

  console.log('Invoice payment succeeded and record created:', invoice.id)
}

async function handleInvoicePaymentFailed(invoice: any) {
  const subscriptionId = invoice.subscription as string

  console.log('Processing invoice payment failed:', {
    invoiceId: invoice.id,
    subscriptionId,
    amount: invoice.amount_due,
    status: invoice.status,
  })

  const dbSubscription = await prisma.subscription.findFirst({
    where: {
      stripeSubscriptionId: subscriptionId,
    },
  })

  if (!dbSubscription) {
    console.warn('Subscription not found for invoice:', subscriptionId)
    return
  }

  // Update subscription status to past_due
  await prisma.subscription.update({
    where: { id: dbSubscription.id },
    data: {
      status: 'past_due',
    },
  })

  // Safely handle the due date
  let dueDate = null
  if (invoice.due_date && invoice.due_date !== null && !isNaN(invoice.due_date)) {
    dueDate = new Date(invoice.due_date * 1000)
  }

  // Create or update invoice record
  await prisma.invoice.upsert({
    where: {
      stripeInvoiceId: invoice.id,
    },
    update: {
      status: invoice.status || 'open',
    },
    create: {
      organizationId: dbSubscription.organizationId,
      subscriptionId: dbSubscription.id,
      invoiceNumber: invoice.number || null,
      amountCents: invoice.amount_due || 0,
      currency: invoice.currency || 'usd',
      status: invoice.status || 'open',
      dueDate: dueDate,
      stripeInvoiceId: invoice.id,
      lineItems: invoice.lines?.data || [],
    },
  })

  console.log('Invoice payment failed and record created:', invoice.id)
}
