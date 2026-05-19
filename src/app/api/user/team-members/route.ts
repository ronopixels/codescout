import { Resend } from 'resend'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { NextRequest, NextResponse } from 'next/server'

const resend = new Resend(process.env.RESEND_API_KEY)

// GET /api/user/team-members - Get team members for specific organization
export async function GET(request: NextRequest) {
  try {
    console.log('Team members API - Starting GET request')
    const session = await auth()
    console.log('Team members API - Session:', {
      hasSession: !!session,
      userEmail: session?.user?.email,
      userId: session?.user?.id,
    })

    if (!session?.user?.email) {
      console.log('Team members API - No session or user email')
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Get organizationId from query params
    const { searchParams } = new URL(request.url)
    const organizationId = searchParams.get('organizationId')

    if (!organizationId) {
      console.log('Team members API - No organizationId provided')
      return NextResponse.json({ error: 'Organization ID is required' }, { status: 400 })
    }

    console.log('Team members API - Fetching team members for organization:', organizationId)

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
      console.log('Team members API - User is not a member of the specified organization')
      return NextResponse.json({ error: 'Access denied to this organization' }, { status: 403 })
    }

    // Fetch organization members with proper error handling
    let teamMembers = []
    try {
      const organizationMembers = await prisma.organizationMember.findMany({
        where: {
          organizationId: organizationId,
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
        orderBy: { createdAt: 'desc' },
      })

      // Transform to match the expected format
      teamMembers = organizationMembers.map((member) => ({
        id: member.id,
        name: member.user.name || member.user.email.split('@')[0],
        email: member.user.email,
        role: member.role,
        status: member.status,
        invitePending: member.invitePending,
        joinedAt: member.joinedAt,
        invitedBy: member.invitedBy,
        inviteToken: member.inviteToken,
        inviteExpiresAt: member.inviteExpiresAt,
        lastActiveAt: member.lastActiveAt,
        createdAt: member.createdAt,
        updatedAt: member.updatedAt,
      }))

      console.log('Team members API - Found team members:', teamMembers.length)
    } catch (dbError) {
      console.error('Database error fetching team members:', dbError)

      // Check if it's a connection error
      if (dbError instanceof Error) {
        console.error('Database connection error details:', {
          message: dbError.message,
          name: dbError.name,
          stack: dbError.stack,
        })
      }

      // Return empty array instead of error if database query fails
      // This allows the UI to show the "no team members" state
      return NextResponse.json({ teamMembers: [] })
    }

    return NextResponse.json({ teamMembers })
  } catch (error) {
    console.error('Error fetching team members:', error)
    console.error('Error details:', {
      message: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : 'No stack trace',
      name: error instanceof Error ? error.name : 'Unknown error type',
    })

    // Return empty array instead of error to prevent UI from breaking
    return NextResponse.json({ teamMembers: [] })
  }
}

// POST /api/user/team-members - Create a new team member
export async function POST(request: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { organizationId, ...validatedData } = body

    if (!organizationId) {
      return NextResponse.json({ error: 'Organization ID is required' }, { status: 400 })
    }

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

    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: {
        email: validatedData.email,
      },
    })

    // Check if user is already a member of this organization
    if (existingUser) {
      const existingMember = await prisma.organizationMember.findFirst({
        where: {
          organizationId: organizationId,
          userId: existingUser.id,
        },
      })

      if (existingMember) {
        return NextResponse.json({ error: 'User is already a member of this organization' }, { status: 409 })
      }
    }

    // Generate invite token
    const inviteToken = crypto.randomUUID()
    const inviteExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days

    let teamMember

    if (existingUser) {
      // User exists, create organization member directly
      teamMember = await prisma.organizationMember.create({
        data: {
          organizationId: organizationId,
          userId: existingUser.id,
          role: validatedData.role || 'member',
          inviteToken,
          inviteExpiresAt,
          invitedBy: session.user.id,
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
    } else {
      // User doesn't exist, we'll need to create a placeholder
      // For now, we'll create a temporary user record
      const tempUser = await prisma.user.create({
        data: {
          email: validatedData.email,
          name: validatedData.name,
        },
      })

      teamMember = await prisma.organizationMember.create({
        data: {
          organizationId: organizationId,
          userId: tempUser.id,
          role: validatedData.role || 'member',
          inviteToken,
          inviteExpiresAt,
          invitedBy: session.user.id,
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
    }

    // Send invitation email
    try {
      const baseUrl = process.env.NEXTAUTH_URL || 'http://localhost:3000'
      const inviteLink = `${baseUrl}/auth/team-invite?token=${inviteToken}&email=${encodeURIComponent(teamMember.user.email)}`

      // Check if Resend API key is configured
      if (!process.env.RESEND_API_KEY) {
        console.warn('RESEND_API_KEY not configured - skipping email send')
        console.log('Invitation link for manual sharing:', inviteLink)
      } else {
        // Determine the "from" email address based on environment
        const fromEmail = process.env.RESEND_FROM_EMAIL || 'Codescout <noreply@codescout.com>'

        const emailResult = await resend.emails.send({
          from: fromEmail,
          to: [teamMember.user.email],
          subject: "You're invited to join CodeScout",
          html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
            <div style="text-align: center; margin-bottom: 30px;">
              <h1 style="color: #10181c; margin: 0;">CodeScout</h1>
              <p style="color: #627681; margin: 10px 0;">AI-powered GitHub security companion</p>
            </div>
            
            <div style="background-color: #f8f9fa; padding: 30px; border-radius: 8px; margin-bottom: 20px;">
              <h2 style="color: #091922; margin-top: 0;">You're invited to join CodeScout</h2>
              <p style="color: #627681; line-height: 1.6;">
                ${session.user.name || 'A team member'} has invited you to join CodeScout. 
                CodeScout helps teams maintain security best practices in their GitHub repositories.
              </p>
              
              <div style="background-color: #e8f4fd; padding: 15px; border-radius: 6px; margin: 20px 0;">
                <p style="color: #0c4a6e; margin: 0; font-weight: bold;">Team:</p>
                <p style="color: #0c4a6e; margin: 5px 0 0 0;">CodeScout Team</p>
                <p style="color: #0c4a6e; margin: 5px 0 0 0;">Role: ${teamMember.role}</p>
              </div>
              
              <div style="text-align: center; margin: 30px 0;">
                <a href="${inviteLink}" 
                   style="display: inline-block; background-color: #10181c; color: white; padding: 14px 28px; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 16px;">
                  Accept Invitation
                </a>
              </div>
              
              <p style="color: #627681; font-size: 14px; margin: 0;">
                If the button doesn't work, copy and paste this link into your browser:
              </p>
              <p style="color: #10181c; font-size: 14px; word-break: break-all; margin: 10px 0;">
                <a href="${inviteLink}" style="color: #10181c;">${inviteLink}</a>
              </p>
            </div>
            
            <div style="text-align: center; color: #627681; font-size: 12px;">
              <p>This invitation will expire in 7 days for security reasons.</p>
              <p>If you didn't expect this invitation, you can safely ignore this email.</p>
            </div>
          </div>
        `,
        })

        if (emailResult.error) {
          console.error('Failed to send invitation email:', emailResult.error)

          // Handle specific Resend errors
          if ('statusCode' in emailResult.error) {
            switch (emailResult.error.statusCode) {
              case 403:
                console.error('Domain verification required for email sending')
                break
              case 422:
                console.error('Email validation failed:', emailResult.error.message)
                break
              default:
                console.error('Email send failed:', emailResult.error.message)
            }
          }
          // Don't fail the request, just log the error
        }
      }
    } catch (emailError) {
      console.error('Error sending invitation email:', emailError)
      // Don't fail the request, just log the error
    }

    // Transform to match expected format
    const transformedTeamMember = {
      id: teamMember.id,
      name: teamMember.user.name || teamMember.user.email.split('@')[0],
      email: teamMember.user.email,
      role: teamMember.role,
      status: teamMember.status,
      invitePending: teamMember.invitePending,
      joinedAt: teamMember.joinedAt,
      invitedBy: teamMember.invitedBy,
      inviteToken: teamMember.inviteToken,
      inviteExpiresAt: teamMember.inviteExpiresAt,
      lastActiveAt: teamMember.lastActiveAt,
      createdAt: teamMember.createdAt,
      updatedAt: teamMember.updatedAt,
    }

    const response: any = { teamMember: transformedTeamMember }

    // Add warning if email wasn't sent
    if (!process.env.RESEND_API_KEY) {
      response.warning = 'Email not sent - RESEND_API_KEY not configured. Invitation link available for manual sharing.'
    }

    return NextResponse.json(response, { status: 201 })
  } catch (error) {
    console.error('Error creating team member:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// PUT /api/user/team-members/:id - Update a team member
export async function PUT(request: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')

    if (!id) {
      return NextResponse.json({ error: 'Team member ID is required' }, { status: 400 })
    }

    const body = await request.json()
    const { organizationId, ...validatedData } = body

    if (!organizationId) {
      return NextResponse.json({ error: 'Organization ID is required' }, { status: 400 })
    }

    // Get the team member
    const teamMember = await prisma.organizationMember.findUnique({
      where: { id },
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
      return NextResponse.json({ error: 'Team member not found' }, { status: 404 })
    }

    // Verify the team member belongs to the specified organization
    if (teamMember.organizationId !== organizationId) {
      return NextResponse.json({ error: 'Team member does not belong to the specified organization' }, { status: 403 })
    }

    // Verify user has access to this organization
    const userOrganization = await prisma.organizationMember.findFirst({
      where: {
        userId: session.user.id,
        organizationId: organizationId,
        status: 'active',
      },
    })

    if (!userOrganization) {
      return NextResponse.json({ error: 'Access denied to this organization' }, { status: 403 })
    }

    const updatedTeamMember = await prisma.organizationMember.update({
      where: { id },
      data: validatedData,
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

    // Transform to match expected format
    const transformedTeamMember = {
      id: updatedTeamMember.id,
      name: updatedTeamMember.user.name || updatedTeamMember.user.email.split('@')[0],
      email: updatedTeamMember.user.email,
      role: updatedTeamMember.role,
      status: updatedTeamMember.status,
      invitePending: updatedTeamMember.invitePending,
      joinedAt: updatedTeamMember.joinedAt,
      invitedBy: updatedTeamMember.invitedBy,
      inviteToken: updatedTeamMember.inviteToken,
      inviteExpiresAt: updatedTeamMember.inviteExpiresAt,
      lastActiveAt: updatedTeamMember.lastActiveAt,
      createdAt: updatedTeamMember.createdAt,
      updatedAt: updatedTeamMember.updatedAt,
    }

    return NextResponse.json({ teamMember: transformedTeamMember })
  } catch (error) {
    console.error('Error updating team member:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// DELETE /api/user/team-members/:id - Remove a team member
export async function DELETE(request: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')
    const organizationId = searchParams.get('organizationId')

    if (!id) {
      return NextResponse.json({ error: 'Team member ID is required' }, { status: 400 })
    }

    if (!organizationId) {
      return NextResponse.json({ error: 'Organization ID is required' }, { status: 400 })
    }

    // Get the team member
    const teamMember = await prisma.organizationMember.findUnique({
      where: { id },
    })

    if (!teamMember) {
      return NextResponse.json({ error: 'Team member not found' }, { status: 404 })
    }

    // Verify the team member belongs to the specified organization
    if (teamMember.organizationId !== organizationId) {
      return NextResponse.json({ error: 'Team member does not belong to the specified organization' }, { status: 403 })
    }

    // Verify user has access to this organization
    const userOrganization = await prisma.organizationMember.findFirst({
      where: {
        userId: session.user.id,
        organizationId: organizationId,
        status: 'active',
      },
    })

    if (!userOrganization) {
      return NextResponse.json({ error: 'Access denied to this organization' }, { status: 403 })
    }

    await prisma.organizationMember.delete({
      where: { id },
    })

    return NextResponse.json({ message: 'Team member removed successfully' })
  } catch (error) {
    console.error('Error removing team member:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
