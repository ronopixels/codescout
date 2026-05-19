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
                  in: ['active', 'trialing', 'past_due'],
                },
              },
            },
          },
        },
      },
    })

    if (!member) {
      return NextResponse.json({ error: 'No organization found' }, { status: 404 })
    }

    const { organization } = member
    const syncedInvoices = []

    // Sync invoices for each subscription
    for (const subscription of organization.subscriptions) {
      if (!subscription.stripeSubscriptionId) continue

      try {
        // Get subscription from Stripe
        const stripeSubscription = await stripe.subscriptions.retrieve(subscription.stripeSubscriptionId, {
          expand: ['latest_invoice', 'latest_invoice.lines'],
        })

        // Get all invoices for this subscription
        const invoices = await stripe.invoices.list({
          subscription: subscription.stripeSubscriptionId,
          limit: 10,
        })

        for (const invoice of invoices.data) {
          try {
            // Safely handle the due date
            let dueDate = null
            if (invoice.due_date && invoice.due_date !== null && !isNaN(invoice.due_date)) {
              dueDate = new Date(invoice.due_date * 1000)
            }

            // Create or update invoice record
            const dbInvoice = await prisma.invoice.upsert({
              where: {
                stripeInvoiceId: invoice.id,
              },
              update: {
                status: invoice.status || 'draft',
                amountCents: invoice.amount_paid || 0,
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
                lineItems:
                  invoice.lines?.data?.map((item) => ({
                    id: item.id,
                    amount: item.amount,
                    currency: item.currency,
                    description: item.description,
                    quantity: item.quantity,
                    unit_amount: (item as any).unit_amount,
                    unit_amount_decimal: (item as any).unit_amount_decimal,
                  })) || [],
              },
            })

            syncedInvoices.push({
              id: dbInvoice.id,
              invoiceNumber: dbInvoice.invoiceNumber,
              amount: dbInvoice.amountCents,
              status: dbInvoice.status,
              createdAt: dbInvoice.createdAt,
            })

            console.log(`Synced invoice: ${invoice.id} -> ${dbInvoice.id}`)
          } catch (invoiceError) {
            console.error(`Error syncing invoice ${invoice.id}:`, invoiceError)
          }
        }
      } catch (subscriptionError) {
        console.error(`Error syncing subscription ${subscription.stripeSubscriptionId}:`, subscriptionError)
      }
    }

    return NextResponse.json({
      success: true,
      message: `Synced ${syncedInvoices.length} invoices`,
      invoices: syncedInvoices,
    })
  } catch (error) {
    console.error('Error syncing invoices:', error)
    return NextResponse.json(
      {
        error: 'Failed to sync invoices',
      },
      { status: 500 },
    )
  }
}
