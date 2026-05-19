import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { NextRequest, NextResponse } from 'next/server'

// POST /api/user/team-members/generate-invite-link - Generate a general invitation link
export async function POST(request: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { organizationId } = body

    if (!organizationId) {
      return NextResponse.json({ error: 'Organization ID is required' }, { status: 400 })
    }

    console.log('Generating invitation link for organization:', organizationId)

    // Verify user is a member of the specified organization
    const userOrganization = await prisma.organizationMember.findFirst({
      where: {
        userId: session.user.id,
        organizationId: organizationId,
        status: 'active',
      },
      include: {
        organization: true,
      },
    })

    if (!userOrganization) {
      return NextResponse.json({ error: 'Access denied to this organization' }, { status: 403 })
    }

    // Generate a unique invite token
    const inviteToken = crypto.randomUUID()
    const inviteExpiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 days

    // Create a temporary user for the invitation
    const tempUser = await prisma.user.create({
      data: {
        name: 'Invited User', // Will be updated when they accept
        email: `invite-${inviteToken.slice(0, 8)}@codescout.com`, // Temporary email
      },
    })

    // Create a general organization member record for the invitation link
    const teamMember = await prisma.organizationMember.create({
      data: {
        organizationId: organizationId,
        userId: tempUser.id,
        role: 'member',
        status: 'invited',
        invitePending: true,
        inviteToken,
        inviteExpiresAt,
        invitedBy: session.user.id,
      },
    })

    // Generate the invitation link
    const baseUrl = process.env.NEXTAUTH_URL || 'http://localhost:3000'
    const inviteLink = `${baseUrl}/auth/team-invite?token=${inviteToken}`

    console.log('Generated invitation link:', inviteLink)

    return NextResponse.json({
      inviteLink,
      inviteToken,
      expiresAt: inviteExpiresAt,
      teamMemberId: teamMember.id,
    })
  } catch (error) {
    console.error('Error generating invitation link:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
