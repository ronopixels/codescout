import { NextRequest, NextResponse } from 'next/server'
import { GitHubDatabaseService } from '@/lib/db/github-db'

// Internal API for database operations - used by Python backend

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const organizationId = searchParams.get('organizationId')

    if (!organizationId) {
      return NextResponse.json({ error: 'organizationId is required' }, { status: 400 })
    }

    const integration = await GitHubDatabaseService.getIntegration(organizationId)
    return NextResponse.json({ integration })
  } catch (error) {
    console.error('Error fetching integration:', error)
    return NextResponse.json({ error: 'Failed to fetch integration' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { userId, organizationId, installationId, isConnected, metadata } = body

    if (!userId || !organizationId || !installationId) {
      return NextResponse.json({ error: 'userId, organizationId, and installationId are required' }, { status: 400 })
    }

    const integration = await GitHubDatabaseService.saveIntegration({
      userId,
      organizationId,
      installationId,
      isConnected,
      metadata,
    })

    return NextResponse.json({ integration })
  } catch (error) {
    console.error('Error saving integration:', error)
    return NextResponse.json({ error: 'Failed to save integration' }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const organizationId = searchParams.get('organizationId')

    if (!organizationId) {
      return NextResponse.json({ error: 'organizationId is required' }, { status: 400 })
    }

    await GitHubDatabaseService.removeIntegration(organizationId)
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error removing integration:', error)
    return NextResponse.json({ error: 'Failed to remove integration' }, { status: 500 })
  }
}
