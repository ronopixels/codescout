import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function POST(request: NextRequest) {
  try {
    const { token, email } = await request.json()

    if (!token || !email) {
      return NextResponse.json({ error: 'Missing token or email' }, { status: 400 })
    }

    // Find the magic link in database
    const magicLink = await prisma.magicLink.findFirst({
      where: {
        token,
        email,
        usedAt: null,
        expiresAt: {
          gt: new Date(),
        },
      },
    })

    if (!magicLink) {
      return NextResponse.json({ error: 'Invalid or expired magic link' }, { status: 400 })
    }

    // Mark the magic link as used
    await prisma.magicLink.update({
      where: { id: magicLink.id },
      data: { usedAt: new Date() },
    })

    // Check if user exists, if not create one
    let user = await prisma.user.findUnique({
      where: { email },
    })

    if (!user) {
      user = await prisma.user.create({
        data: {
          email,
          name: email.split('@')[0], // Use email prefix as name
        },
      })
    }

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
      },
    })
  } catch (error) {
    console.error('Error verifying magic link:', error)
    return NextResponse.json(
      {
        error: 'Failed to verify magic link',
      },
      { status: 500 },
    )
  }
}
