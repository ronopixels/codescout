import { Resend } from 'resend'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { NextRequest, NextResponse } from 'next/server'

const resend = new Resend(process.env.RESEND_API_KEY)

export async function POST(request: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const validatedData = body

    // Get the organization member details
    const teamMember = await prisma.organizationMember.findUnique({
      where: { id: validatedData.teamMemberId || body.teamMemberId },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        inviter: {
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

    // Verify user has admin access to this organization
    const userOrg = await prisma.organizationMember.findFirst({
      where: {
        user: { email: session.user.email },
        role: { in: ['owner', 'admin'] },
      },
    })

    if (!userOrg) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
    }

    // Generate or update invite token
    const inviteToken = crypto.randomUUID()
    const inviteExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days

    // Update organization member with new invite token
    await prisma.organizationMember.update({
      where: { id: validatedData.teamMemberId || body.teamMemberId },
      data: {
        inviteToken,
        inviteExpiresAt,
        status: 'invited',
        invitePending: true,
      },
    })

    // Create the invite link URL
    const baseUrl = process.env.NEXTAUTH_URL || 'http://localhost:3000'
    const inviteLink = `${baseUrl}/auth/team-invite?token=${inviteToken}&email=${encodeURIComponent(teamMember.user.email)}`

    // Determine the "from" email address based on environment
    const fromEmail = process.env.RESEND_FROM_EMAIL || 'Codescout <noreply@codescout.com>'

    // Send invitation email using Resend
    const emailResult = await resend.emails.send({
      from: fromEmail,
      to: [teamMember.user.email],
      subject: `You're invited to join ${teamMember.name} on CodeScout`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: #10181c; margin: 0;">CodeScout</h1>
            <p style="color: #627681; margin: 10px 0;">AI-powered GitHub security companion</p>
          </div>
          
          <div style="background-color: #f8f9fa; padding: 30px; border-radius: 8px; margin-bottom: 20px;">
            <h2 style="color: #091922; margin-top: 0;">You're invited to join ${teamMember.user.name || teamMember.user.email.split('@')[0]}</h2>
            <p style="color: #627681; line-height: 1.6;">
              ${teamMember.inviter?.name || 'A team member'} has invited you to join their organization on CodeScout. 
              CodeScout helps teams maintain security best practices in their GitHub repositories.
            </p>
            
            <div style="background-color: #e8f4fd; padding: 15px; border-radius: 6px; margin: 20px 0;">
              <p style="color: #0c4a6e; margin: 0; font-weight: bold;">Organization:</p>
              <p style="color: #0c4a6e; margin: 5px 0 0 0;">${teamMember.user.name || teamMember.user.email.split('@')[0]}</p>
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

    // Check if there was an error in the response
    if (emailResult.error) {
      console.error('Resend error:', emailResult.error)

      // Handle specific Resend errors
      if ('statusCode' in emailResult.error) {
        switch (emailResult.error.statusCode) {
          case 403:
            return NextResponse.json(
              {
                error: 'Email sending is currently limited to verified domains. Please contact support.',
                details: 'Domain verification required for production email sending.',
                code: 'DOMAIN_VERIFICATION_REQUIRED',
              },
              { status: 403 },
            )
          case 422:
            return NextResponse.json(
              {
                error: 'Invalid email address or domain not verified.',
                details: emailResult.error.message || 'Email validation failed',
                code: 'EMAIL_VALIDATION_FAILED',
              },
              { status: 422 },
            )
          default:
            return NextResponse.json(
              {
                error: 'Failed to send invitation email',
                details: emailResult.error.message || 'Unknown Resend error',
                code: 'EMAIL_SEND_FAILED',
              },
              { status: 500 },
            )
        }
      }

      return NextResponse.json(
        {
          error: 'Failed to send invitation email',
          details: emailResult.error.message || 'Unknown Resend error',
          code: 'EMAIL_SEND_FAILED',
        },
        { status: 500 },
      )
    }

    return NextResponse.json({
      success: true,
      message: 'Invitation sent successfully',
      teamMember: {
        id: teamMember.id,
        email: teamMember.email,
        name: teamMember.name,
        status: 'invited',
        invitePending: true,
      },
    })
  } catch (error) {
    console.error('Error sending team invitation:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
