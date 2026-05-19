import { auth } from '@/lib/auth'
import { getGitHubApp } from '@/lib/github-app'
import { NextRequest, NextResponse } from 'next/server'
import { GitHubDatabaseService } from '@/lib/db/github-db'

/**
 * GET /api/github/repositories
 * Get repositories for an organization with GitHub integration
 *
 * Query Parameters:
 * - organizationId: Required organization ID
 * - sync: Optional boolean to force sync from GitHub
 *
 * Returns:
 * - repositories: Array of repository data
 * - fromCache: Boolean indicating if data came from cache
 */
export async function GET(request: NextRequest) {
  console.log('🎯 [API] GET /api/github/repositories')

  try {
    // Authentication check
    const session = await auth()
    const userId = session?.user?.id

    if (!userId) {
      console.warn('❌ Unauthorized access attempt to repositories endpoint')
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Extract and validate parameters
    const { searchParams } = new URL(request.url)
    const organizationId = searchParams.get('organizationId')
    const forceSync = searchParams.get('sync') === 'true'

    if (!organizationId) {
      console.warn('❌ Missing organizationId parameter')
      return NextResponse.json({ error: 'Organization ID is required' }, { status: 400 })
    }

    console.log(`📚 Fetching repositories for organization: ${organizationId} (forceSync: ${forceSync})`)

    // Verify user access to organization
    const userMember = await GitHubDatabaseService.getUserOrganizationMember(userId, organizationId)
    if (!userMember) {
      console.warn(`❌ User ${userId} denied access to organization: ${organizationId}`)
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    // Get organization's GitHub integration to ensure data isolation
    const integration = await GitHubDatabaseService.getIntegration(organizationId)
    if (!integration?.installationId) {
      console.warn(`❌ No GitHub integration found for organization: ${organizationId}`)
      return NextResponse.json(
        {
          error: 'GitHub integration not found. Please install and connect the GitHub App for this organization.',
          repositories: [],
        },
        { status: 404 },
      )
    }

    // Check for stored repositories first (unless force sync)
    if (!forceSync) {
      const storedRepos = await GitHubDatabaseService.getRepositories(organizationId)
      if (storedRepos && storedRepos.length > 0) {
        console.log(`✅ Returning ${storedRepos.length} cached repositories`)
        return NextResponse.json({
          repositories: storedRepos,
          fromCache: true,
        })
      }
    }

    // Use the integration we already fetched above

    // Fetch repositories from GitHub
    try {
      console.log(`📡 Fetching repositories from GitHub for installation: ${integration.installationId}`)

      const githubApp = getGitHubApp()

      // Get installation access token
      const tokenData = await githubApp.getInstallationAccessToken(integration.installationId)

      // Fetch all repositories
      const reposData = await githubApp.getAllRepositories(tokenData.token)
      console.log(`📚 Found ${reposData.length} repositories from GitHub`)

      // Transform and save repositories to database
      const transformedRepos = []
      for (const repo of reposData) {
        try {
          const savedRepo = await GitHubDatabaseService.saveRepository(organizationId, {
            externalId: repo.id.toString(),
            name: repo.name,
            fullName: repo.full_name,
            url: repo.html_url,
            defaultBranch: repo.default_branch || 'main',
            visibility: repo.private ? 'private' : 'public',
            description: repo.description || '',
            prScanningEnabled: true, // Default to enabled
          })
          transformedRepos.push(savedRepo)
        } catch (repoError) {
          console.error(`❌ Failed to save repository ${repo.full_name}:`, repoError)
        }
      }

      console.log(`✅ Successfully processed ${transformedRepos.length} repositories`)

      return NextResponse.json({
        repositories: transformedRepos,
        fromCache: false,
        syncedAt: new Date().toISOString(),
      })
    } catch (fetchError: any) {
      console.error('❌ Error fetching repositories from GitHub:', fetchError)

      // Provide specific error messages
      if (fetchError.message?.includes('installation token')) {
        return NextResponse.json(
          {
            error: 'Failed to get GitHub access token',
            repositories: [],
          },
          { status: 401 },
        )
      }

      if (fetchError.message?.includes('credentials not configured')) {
        return NextResponse.json(
          {
            error: 'GitHub App not properly configured',
            repositories: [],
          },
          { status: 500 },
        )
      }

      return NextResponse.json(
        {
          error: 'Failed to fetch repositories from GitHub',
          repositories: [],
        },
        { status: 500 },
      )
    }
  } catch (error) {
    console.error('❌ [API] Error in repositories endpoint:', error)
    return NextResponse.json(
      {
        error: 'Failed to fetch repositories',
      },
      { status: 500 },
    )
  }
}
