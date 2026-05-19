import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  try {
    const session = await auth()

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'No session found' }, { status: 401 })
    }

    const userId = session.user.id

    // Check if user exists in database
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, name: true },
    })

    if (!user) {
      console.log('❌ User not found in database:', userId)
      return NextResponse.json({ error: 'User not found in database' }, { status: 404 })
    }

    console.log('✅ User validated in database:', user.email)

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
      },
    })
  } catch (error) {
    console.error('Error validating session:', error)
    return NextResponse.json({ error: 'Failed to validate session' }, { status: 500 })
  }
}
