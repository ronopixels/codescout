import { auth } from '@/lib/auth'
import { NextRequest, NextResponse } from 'next/server'
import { GitHubDatabaseService } from '@/lib/db/github-db'

/**
 * PATCH /api/github/repositories/settings
 * Update repository settings
 */
export async function PATCH(request: NextRequest) {
  console.log('🎯 [API] PATCH /api/github/repositories/settings')

  try {
    // Authentication check
    const session = await auth()
    const userId = session?.user?.id

    if (!userId) {
      console.warn('❌ Unauthorized access to repository settings endpoint')
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Parse request body
    const { organizationId, repositoryId, settings } = await request.json()

    if (!organizationId || !repositoryId || !settings) {
      console.warn('❌ Missing required parameters')
      return NextResponse.json({ error: 'Organization ID, repository ID, and settings are required' }, { status: 400 })
    }

    console.log(`⚙️  Updating repository settings:`, {
      organizationId,
      repositoryId,
      settings: Object.keys(settings),
    })

    // Verify user access to organization
    const userMember = await GitHubDatabaseService.getUserOrganizationMember(userId, organizationId)
    if (!userMember) {
      console.warn(`❌ User ${userId} denied access to organization: ${organizationId}`)
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    // Update repository settings
    const updatedRepository = await GitHubDatabaseService.updateRepositorySettings(
      repositoryId,
      organizationId,
      settings,
    )

    console.log(`✅ Repository settings updated: ${repositoryId}`)

    return NextResponse.json({
      success: true,
      repository: updatedRepository,
    })
  } catch (error) {
    console.error('❌ [API] Error in repository settings endpoint:', error)
    return NextResponse.json({ error: 'Failed to update repository settings' }, { status: 500 })
  }
}
