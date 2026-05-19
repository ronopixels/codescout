import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { NextRequest, NextResponse } from 'next/server'

// GET: Get all organizations for user or check if user has organization
export async function GET(request: NextRequest) {
  try {
    const session = await auth()

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const userId = session.user.id
    const { searchParams } = new URL(request.url)
    const action = searchParams.get('action')

    // If action is 'check', just check if user has any organization
    if (action === 'check') {
      const existingMember = await prisma.organizationMember.findFirst({
        where: {
          userId,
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

      if (existingMember) {
        return NextResponse.json({
          success: true,
          hasOrganization: true,
          organizationId: existingMember.organizationId,
          organization: existingMember.organization,
          message: 'User already has an organization',
        })
      }

      return NextResponse.json({
        success: true,
        hasOrganization: false,
        message: 'User does not have an organization',
      })
    }

    // Default action: fetch all organizations for user
    const organizationMembers = await prisma.organizationMember.findMany({
      where: {
        userId,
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
      orderBy: {
        joinedAt: 'asc',
      },
    })

    // Transform the data to match the expected format
    const organizations = organizationMembers.map((member) => ({
      id: member.organization.id,
      name: member.organization.name,
      slug: member.organization.slug,
      role: member.role,
      logoUrl: member.organization.logoUrl,
      subscriptionPlan: member.organization.subscriptionPlan,
      isActive: true,
    }))

    return NextResponse.json({
      success: true,
      organizations,
      message: `Found ${organizations.length} organization(s)`,
    })
  } catch (error) {
    console.error('Error fetching organizations:', error)
    return NextResponse.json({ error: 'Failed to fetch organizations' }, { status: 500 })
  }
}

// POST: Create organization with onboarding data
export async function POST(request: NextRequest) {
  try {
    const session = await auth()

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const userId = session.user.id
    const userEmail = session.user.email

    // Note: Removed the check that prevented creating additional organizations
    // Users can now create multiple organizations

    // Parse request body
    const body = await request.json()
    const { organizationName, logoUrl } = body

    if (!organizationName?.trim()) {
      return NextResponse.json({ error: 'Organization name is required' }, { status: 400 })
    }

    // Create a new organization for this user
    const orgSlug = `${organizationName.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${Date.now()}`

    const org = await prisma.organization.create({
      data: {
        name: organizationName.trim(),
        slug: orgSlug,
        ownerId: userId,
        logoUrl: logoUrl || null,
        subscriptionPlan: 'free', // Default to free plan
      },
    })

    // Add user as owner
    await prisma.organizationMember.create({
      data: {
        organizationId: org.id,
        userId: userId,
        role: 'owner',
        status: 'active',
        joinedAt: new Date(), // Set join date for owners
      },
    })

    // Create a free trial subscription
    const trialEndDate = new Date()
    trialEndDate.setDate(trialEndDate.getDate() + 14) // 14-day free trial

    const subscription = await prisma.subscription.create({
      data: {
        organizationId: org.id,
        plan: 'free',
        status: 'trialing',
        trialEndsAt: trialEndDate,
        currentPeriodStart: new Date(),
        currentPeriodEnd: trialEndDate,
        metadata: {
          trialDays: 14,
          source: 'onboarding_created',
        },
      },
    })

    console.log('Created organization and subscription:', {
      organizationId: org.id,
      subscriptionId: subscription.id,
      trialEndsAt: trialEndDate,
    })

    return NextResponse.json({
      success: true,
      organizationId: org.id,
      organization: {
        id: org.id,
        name: org.name,
        slug: org.slug,
        logoUrl: org.logoUrl,
        subscriptionPlan: org.subscriptionPlan,
      },
      subscription: {
        id: subscription.id,
        plan: subscription.plan,
        status: subscription.status,
        trialEndsAt: subscription.trialEndsAt,
      },
      message: 'Created new organization with free trial',
    })
  } catch (error) {
    console.error('Error creating organization:', error)
    return NextResponse.json({ error: 'Failed to create organization' }, { status: 500 })
  }
}

// PUT: Update organization
export async function PUT(request: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')

    if (!id) {
      return NextResponse.json({ error: 'Organization ID is required' }, { status: 400 })
    }

    const body = await request.json()
    const { name, logoUrl } = body

    // Check if user has access to this organization
    const member = await prisma.organizationMember.findFirst({
      where: {
        organizationId: id,
        userId: session.user.id,
        status: 'active',
      },
    })

    if (!member) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    // Update organization
    const updatedOrg = await prisma.organization.update({
      where: { id },
      data: {
        name: name?.trim(),
        logoUrl: logoUrl || null,
      },
    })

    return NextResponse.json({
      success: true,
      organization: {
        id: updatedOrg.id,
        name: updatedOrg.name,
        slug: updatedOrg.slug,
        logoUrl: updatedOrg.logoUrl,
        subscriptionPlan: updatedOrg.subscriptionPlan,
      },
      message: 'Organization updated successfully',
    })
  } catch (error) {
    console.error('Error updating organization:', error)
    return NextResponse.json({ error: 'Failed to update organization' }, { status: 500 })
  }
}

// DELETE: Delete organization
export async function DELETE(request: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')

    if (!id) {
      return NextResponse.json({ error: 'Organization ID is required' }, { status: 400 })
    }

    // Check if user is the owner of this organization
    const member = await prisma.organizationMember.findFirst({
      where: {
        organizationId: id,
        userId: session.user.id,
        role: 'owner',
        status: 'active',
      },
    })

    if (!member) {
      return NextResponse.json({ error: 'Only organization owners can delete organizations' }, { status: 403 })
    }

    // Delete organization (this will cascade delete all related data)
    await prisma.organization.delete({
      where: { id },
    })

    return NextResponse.json({
      success: true,
      message: 'Organization deleted successfully',
    })
  } catch (error) {
    console.error('Error deleting organization:', error)
    return NextResponse.json({ error: 'Failed to delete organization' }, { status: 500 })
  }
}
