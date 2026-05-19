import { prisma } from '@/lib/prisma'
import { NextRequest, NextResponse } from 'next/server'

// POST /api/user/team-members/accept-invite - Accept a team invitation
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { token, email } = body

    if (!token) {
      return NextResponse.json({ error: 'Token is required' }, { status: 400 })
    }

    console.log('Accepting team invitation:', { token, email })

    // Find the organization member by token
    const teamMember = await prisma.organizationMember.findFirst({
      where: {
        inviteToken: token,
        status: 'invited',
        invitePending: true,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    })

    if (!teamMember) {
      return NextResponse.json({ error: 'Invalid or expired invitation' }, { status: 404 })
    }

    // Check if invitation has expired
    if (teamMember.inviteExpiresAt && new Date() > teamMember.inviteExpiresAt) {
      return NextResponse.json({ error: 'Invitation has expired' }, { status: 410 })
    }

    // If this is a general invitation (temporary email), require email parameter
    if (teamMember.user.email.startsWith('invite-') && !email) {
      return NextResponse.json({ error: 'Email is required for this invitation' }, { status: 400 })
    }

    // Update the team member to mark invitation as accepted
    const updateData: any = {
      status: 'active',
      invitePending: false,
      joinedAt: new Date(),
      lastActiveAt: new Date(),
      inviteToken: null, // Clear the token after use
      inviteExpiresAt: null,
    }

    // If email is provided and this is a general invitation, handle user linking
    if (email && teamMember.user.email.startsWith('invite-')) {
      // Check if a user with this email already exists
      const existingUser = await prisma.user.findUnique({
        where: { email: email },
      })

      if (existingUser) {
        // User already exists, link them to the organization instead
        // First, update the organization member to point to the existing user
        await prisma.organizationMember.update({
          where: { id: teamMember.id },
          data: {
            userId: existingUser.id,
            status: 'active',
            invitePending: false,
            joinedAt: new Date(),
            lastActiveAt: new Date(),
            inviteToken: null,
            inviteExpiresAt: null,
          },
        })

        // Delete the temporary user
        await prisma.user.delete({
          where: { id: teamMember.user.id },
        })

        // Return success response
        return NextResponse.json({
          message: 'Invitation accepted successfully',
          teamMember: {
            id: teamMember.id,
            name: existingUser.name || existingUser.email.split('@')[0],
            email: existingUser.email,
            role: teamMember.role,
            status: 'active',
          },
        })
      } else {
        // No existing user, update the temporary user
        await prisma.user.update({
          where: { id: teamMember.user.id },
          data: {
            email: email,
            name: email.split('@')[0], // Use email prefix as name
          },
        })
      }
    }

    const updatedTeamMember = await prisma.organizationMember.update({
      where: { id: teamMember.id },
      data: updateData,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    })

    console.log('Team invitation accepted:', { teamMemberId: updatedTeamMember.id, email })

    return NextResponse.json({
      message: 'Invitation accepted successfully',
      teamMember: {
        id: updatedTeamMember.id,
        name: updatedTeamMember.user.name || updatedTeamMember.user.email.split('@')[0],
        email: updatedTeamMember.user.email,
        role: updatedTeamMember.role,
        status: updatedTeamMember.status,
      },
    })
  } catch (error) {
    console.error('Error accepting team invitation:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
