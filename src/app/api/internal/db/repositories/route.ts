import { NextRequest, NextResponse } from 'next/server'
import { GitHubDatabaseService } from '@/lib/db/github-db'

// Internal API for repository database operations - used by Python backend

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const organizationId = searchParams.get('organizationId')

    if (!organizationId) {
      return NextResponse.json({ error: 'organizationId is required' }, { status: 400 })
    }

    const repositories = await GitHubDatabaseService.getRepositories(organizationId)
    return NextResponse.json({ repositories })
  } catch (error) {
    console.error('Error fetching repositories:', error)
    return NextResponse.json({ error: 'Failed to fetch repositories' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { organizationId, repository } = body

    if (!organizationId || !repository) {
      return NextResponse.json({ error: 'organizationId and repository data are required' }, { status: 400 })
    }

    const savedRepo = await GitHubDatabaseService.saveRepository(organizationId, repository)

    return NextResponse.json({ repository: savedRepo })
  } catch (error) {
    console.error('Error saving repository:', error)
    return NextResponse.json({ error: 'Failed to save repository' }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json()
    const { organizationId, repositories } = body

    if (!organizationId || !repositories || !Array.isArray(repositories)) {
      return NextResponse.json({ error: 'organizationId and repositories array are required' }, { status: 400 })
    }

    await GitHubDatabaseService.saveRepositories(organizationId, repositories)

    return NextResponse.json({
      success: true,
      count: repositories.length,
    })
  } catch (error) {
    console.error('Error saving repositories:', error)
    return NextResponse.json({ error: 'Failed to save repositories' }, { status: 500 })
  }
}
