import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(request: NextRequest) {
  try {
    const session = await auth()

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const userId = session.user.id

    // Check if user already has an organization
    const existingMember = await prisma.organizationMember.findFirst({
      where: {
        userId,
        status: 'active',
      },
    })

    if (existingMember) {
      return NextResponse.json({
        success: true,
        needsOnboarding: false,
        organizationId: existingMember.organizationId,
        message: 'User already has an organization',
      })
    }

    return NextResponse.json({
      success: true,
      needsOnboarding: true,
      message: 'User needs onboarding',
    })
  } catch (error) {
    console.error('Error checking onboarding status:', error)
    return NextResponse.json({ error: 'Failed to check onboarding status' }, { status: 500 })
  }
}
