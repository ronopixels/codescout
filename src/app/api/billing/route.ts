import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(request: NextRequest) {
  try {
    const session = await auth()

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Get organizationId from query params or use current organization
    const { searchParams } = new URL(request.url)
    const organizationId = searchParams.get('organizationId')

    // Find the user's membership in the specified organization or their current active organization
    const whereClause = organizationId
      ? { userId: session.user.id, organizationId: organizationId, status: 'active' as const }
      : { userId: session.user.id, status: 'active' as const }

    const member = await prisma.organizationMember.findFirst({
      where: whereClause,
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
              take: 1,
            },
            invoices: {
              where: {
                status: {
                  in: ['open', 'paid'],
                },
              },
              orderBy: {
                createdAt: 'desc',
              },
              take: 10,
            },
          },
        },
      },
    })

    if (!member) {
      return NextResponse.json({
        organization: null,
        subscription: null,
        invoices: [],
        message: 'Organization setup in progress',
      })
    }

    const { organization } = member
    const currentSubscription = organization.subscriptions[0] || null

    // Return user role for permission checking
    return NextResponse.json({
      organization: {
        id: organization.id,
        name: organization.name,
        slug: organization.slug,
        subscriptionPlan: organization.subscriptionPlan,
      },
      userRole: member.role,
      canManageBilling: member.role === 'owner',
      subscription: currentSubscription
        ? {
            id: currentSubscription.id,
            plan: currentSubscription.plan,
            status: currentSubscription.status,
            currentPeriodStart: currentSubscription.currentPeriodStart,
            currentPeriodEnd: currentSubscription.currentPeriodEnd,
            trialEndsAt: currentSubscription.trialEndsAt,
            canceledAt: currentSubscription.canceledAt,
            cancelAt: currentSubscription.cancelAt,
            stripeSubscriptionId: currentSubscription.stripeSubscriptionId,
            stripeCustomerId: currentSubscription.stripeCustomerId,
          }
        : null,
      invoices: organization.invoices.map((invoice) => ({
        id: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        amountCents: invoice.amountCents,
        currency: invoice.currency,
        status: invoice.status,
        dueDate: invoice.dueDate,
        paidAt: invoice.paidAt,
        createdAt: invoice.createdAt,
        stripeInvoiceId: invoice.stripeInvoiceId,
      })),
    })
  } catch (error) {
    console.error('Error fetching billing data:', error)
    return NextResponse.json({ error: 'Failed to fetch billing data' }, { status: 500 })
  }
}
