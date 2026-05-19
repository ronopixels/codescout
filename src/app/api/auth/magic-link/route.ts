import { Resend } from 'resend'
import { prisma } from '@/lib/prisma'
import { isValidEmail } from '@/lib/utils'
import { NextRequest, NextResponse } from 'next/server'

const resend = new Resend(process.env.RESEND_API_KEY)

export async function POST(request: NextRequest) {
  try {
    const { email } = await request.json()

    // Validate email
    if (!email || !isValidEmail(email)) {
      return NextResponse.json({ error: 'Invalid email address' }, { status: 400 })
    }

    // Check if user exists in database
    const existingUser = await prisma.user.findUnique({
      where: { email },
    })

    if (!existingUser) {
      return NextResponse.json(
        {
          error: 'Account not found',
          message: 'No account found with this email address. Please first create an account using GitHub or Google.',
          code: 'USER_NOT_FOUND',
        },
        { status: 404 },
      )
    }

    // Generate a secure token
    const token = crypto.randomUUID()
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000) // 10 minutes

    // Store the magic link in database
    await prisma.magicLink.create({
      data: {
        email,
        token,
        expiresAt,
      },
    })

    // Create the magic link URL
    const baseUrl = process.env.NEXTAUTH_URL || 'http://localhost:3000'
    const magicLink = `${baseUrl}/auth/magic-link?token=${token}&email=${encodeURIComponent(email)}`

    // Determine the "from" email address based on environment
    const fromEmail = process.env.RESEND_FROM_EMAIL || 'Codescout <noreply@codescout.com>'

    // Send email using Resend
    const emailResult = await resend.emails.send({
      from: fromEmail,
      to: [email],
      subject: 'Sign in to CodeScout',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: #10181c; margin: 0;">CodeScout</h1>
            <p style="color: #627681; margin: 10px 0;">AI-powered GitHub security companion</p>
          </div>
          
          <div style="background-color: #f8f9fa; padding: 30px; border-radius: 8px; margin-bottom: 20px;">
            <h2 style="color: #091922; margin-top: 0;">Sign in to CodeScout</h2>
            <p style="color: #627681; line-height: 1.6;">
              Click the button below to securely sign in to your CodeScout account. This link will expire in 10 minutes.
            </p>
            
            <div style="text-align: center; margin: 30px 0;">
              <a href="${magicLink}" 
                 style="display: inline-block; background-color: #10181c; color: white; padding: 14px 28px; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 16px;">
                Sign in to CodeScout
              </a>
            </div>
            
            <p style="color: #627681; font-size: 14px; margin: 0;">
              If the button doesn't work, copy and paste this link into your browser:
            </p>
            <p style="color: #10181c; font-size: 14px; word-break: break-all; margin: 10px 0;">
              <a href="${magicLink}" style="color: #10181c;">${magicLink}</a>
            </p>
          </div>
          
          <div style="text-align: center; color: #627681; font-size: 12px;">
            <p>If you didn't request this email, you can safely ignore it.</p>
            <p>This link will expire in 10 minutes for security reasons.</p>
          </div>
        </div>
      `,
    })

    // Check if there was an error in the response
    if (emailResult.error) {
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
                error: 'Failed to send email due to service configuration.',
                details: emailResult.error.message || 'Unknown Resend error',
                code: 'EMAIL_SEND_FAILED',
              },
              { status: 500 },
            )
        }
      }

      return NextResponse.json(
        {
          error: 'Failed to send email due to service configuration.',
          details: emailResult.error.message || 'Unknown Resend error',
          code: 'EMAIL_SEND_FAILED',
        },
        { status: 500 },
      )
    }

    return NextResponse.json({
      success: true,
      message: 'Magic link sent successfully',
    })
  } catch (error) {
    console.error('Error sending magic link:', error)

    return NextResponse.json(
      {
        error: 'Failed to send magic link. Please try again.',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 },
    )
  }
}
