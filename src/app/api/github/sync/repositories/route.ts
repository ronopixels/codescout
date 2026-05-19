import { auth } from '@/lib/auth'
import { getGitHubApp } from '@/lib/github-app'
import { NextRequest, NextResponse } from 'next/server'
import { GitHubDatabaseService } from '@/lib/db/github-db'

export async function POST(request: NextRequest) {
  try {
    const session = await auth()
    const userId = session?.user?.id

    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Get user's organization
    const organizationId = await GitHubDatabaseService.getOrganizationByUser(userId)
    if (!organizationId) {
      return NextResponse.json({ error: 'No organization found' }, { status: 404 })
    }

    // Get integration info
    const integration = await GitHubDatabaseService.getIntegration(organizationId)
    if (!integration?.installationId) {
      return NextResponse.json({ error: 'GitHub App not installed' }, { status: 404 })
    }

    try {
      const githubApp = getGitHubApp()

      // Get installation token
      const tokenData = await githubApp.getInstallationAccessToken(integration.installationId)

      // Fetch all repositories accessible by the installation
      const reposData = await githubApp.getInstallationRepositories(tokenData.token)
      const repositories = reposData.repositories || []

      // Transform and store repositories in database
      const transformedRepos = await Promise.all(
        repositories.map(async (repo: any) => {
          return await GitHubDatabaseService.saveRepository(organizationId, {
            externalId: repo.id.toString(),
            name: repo.name,
            fullName: repo.full_name,
            url: repo.html_url,
            defaultBranch: repo.default_branch,
            visibility: repo.private ? 'private' : 'public',
            description: repo.description || '',
            prScanningEnabled: true, // Default to enabled
          })
        }),
      )

      return NextResponse.json({
        success: true,
        count: transformedRepos.length,
        repositories: transformedRepos,
        syncedAt: new Date().toISOString(),
      })
    } catch (appError: any) {
      if (appError.message?.includes('GitHub App credentials not configured')) {
        return NextResponse.json({ error: 'GitHub App not configured' }, { status: 500 })
      }
      throw appError
    }
  } catch (error) {
    console.error('Error syncing repositories:', error)
    return NextResponse.json({ error: 'Failed to sync repositories' }, { status: 500 })
  }
}

export async function GET(request: NextRequest) {
  try {
    const session = await auth()
    const userId = session?.user?.id

    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Get user's organization
    const organizationId = await GitHubDatabaseService.getOrganizationByUser(userId)
    if (!organizationId) {
      return NextResponse.json({ repositories: [] })
    }

    // Get stored repositories from database
    const repositories = await GitHubDatabaseService.getRepositories(organizationId)

    return NextResponse.json({
      repositories,
      lastSyncedAt: repositories[0]?.lastSyncedAt || null,
      count: repositories.length,
    })
  } catch (error) {
    console.error('Error fetching repositories:', error)
    return NextResponse.json({ error: 'Failed to fetch repositories' }, { status: 500 })
  }
}
