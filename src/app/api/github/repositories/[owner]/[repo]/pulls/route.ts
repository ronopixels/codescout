import { auth } from '@/lib/auth'
import { getGitHubApp } from '@/lib/github-app'
import { NextRequest, NextResponse } from 'next/server'
import { GitHubDatabaseService } from '@/lib/db/github-db'

/**
 * GET /api/github/repositories/[owner]/[repo]/pulls
 * Get pull requests for a specific repository
 *
 * Query Parameters:
 * - organizationId: Required organization ID
 * - state: Optional PR state filter (open, closed, all) - defaults to 'all'
 * - limit: Optional limit for results - defaults to 20
 * - save: Optional boolean to save PRs to database
 *
 * Returns:
 * - pulls: Array of pull request data
 * - repository: Repository information
 */
export async function GET(request: NextRequest, context: { params: { owner: string; repo: string } }) {
  const { owner, repo } = context.params
  console.log(`🎯 [API] GET /api/github/repositories/${owner}/${repo}/pulls`)

  try {
    // Authentication check
    const session = await auth()
    const userId = session?.user?.id

    if (!userId) {
      console.warn('❌ Unauthorized access attempt to pull requests endpoint')
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Extract and validate parameters
    const { searchParams } = new URL(request.url)
    const organizationId = searchParams.get('organizationId')
    const state = (searchParams.get('state') || 'all') as 'open' | 'closed' | 'all'
    const limit = parseInt(searchParams.get('limit') || '20', 10)
    const saveToDB = searchParams.get('save') === 'true'

    if (!organizationId) {
      console.warn('❌ Missing organizationId parameter')
      return NextResponse.json({ error: 'Organization ID is required' }, { status: 400 })
    }

    console.log(`📋 Fetching ${state} pull requests for ${owner}/${repo} (limit: ${limit})`)

    // Verify user access to organization
    const userMember = await GitHubDatabaseService.getUserOrganizationMember(userId, organizationId)
    if (!userMember) {
      console.warn(`❌ User ${userId} denied access to organization: ${organizationId}`)
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    // Get integration for this organization
    const integration = await GitHubDatabaseService.getIntegration(organizationId)
    if (!integration?.installationId) {
      console.warn(`❌ No GitHub integration found for organization: ${organizationId}`)
      return NextResponse.json(
        {
          error: 'GitHub integration not found for this organization',
          pulls: [],
        },
        { status: 404 },
      )
    }

    // Check if repository exists in our database
    const repository = await GitHubDatabaseService.getRepositoryByFullName(organizationId, `${owner}/${repo}`)

    // Fetch pull requests from GitHub
    try {
      console.log(`📡 Fetching PRs from GitHub for installation: ${integration.installationId}`)
      console.log(`🔍 Repository in database: ${repository ? 'Found' : 'Not found'}`)

      const githubApp = getGitHubApp()

      // Get installation access token
      const tokenData = await githubApp.getInstallationAccessToken(integration.installationId)

      // Fetch pull requests with specified parameters
      console.log(`🔍 Fetching PRs with params: state=${state}, limit=${Math.min(limit, 100)}`)

      const pullRequestsData = await githubApp.getPullRequests(
        tokenData.token,
        owner,
        repo,
        state,
        1, // page
        Math.min(limit, 100), // GitHub API limit
      )

      console.log(`📋 Found ${pullRequestsData.length} pull requests from GitHub for ${owner}/${repo}`)
      console.log(
        `📊 Sample PR data:`,
        pullRequestsData.slice(0, 2).map((pr) => ({
          number: pr.number,
          title: pr.title,
          state: pr.state,
          created_at: pr.created_at,
        })),
      )

      // Transform to our frontend format
      const transformedPulls = pullRequestsData.map((pr: any) => ({
        id: pr.id,
        number: pr.number,
        title: pr.title,
        state: pr.state,
        author: pr.user?.login || 'unknown',
        author_avatar: pr.user?.avatar_url || '',
        created_at: pr.created_at,
        updated_at: pr.updated_at,
        head_ref: pr.head?.ref || '',
        base_ref: pr.base?.ref || '',
        changed_files: pr.changed_files || 0,
        additions: pr.additions || 0,
        deletions: pr.deletions || 0,
        url: pr.html_url,
        repository: `${owner}/${repo}`,
      }))

      // Optionally save to database
      if (saveToDB && repository) {
        console.log('💾 Saving pull requests to database')
        try {
          for (const pr of pullRequestsData) {
            await GitHubDatabaseService.savePullRequest(repository.id, {
              externalId: pr.id.toString(),
              number: pr.number,
              title: pr.title,
              state: pr.state,
              authorUsername: pr.user?.login,
              authorAvatar: pr.user?.avatar_url,
              url: pr.html_url,
              description: pr.body,
              headRef: pr.head?.ref,
              baseRef: pr.base?.ref,
              headSha: pr.head?.sha,
              githubCreatedAt: new Date(pr.created_at),
              githubUpdatedAt: new Date(pr.updated_at),
            })
          }
          console.log(`✅ Saved ${pullRequestsData.length} pull requests to database`)
        } catch (saveError) {
          console.error('❌ Error saving pull requests to database:', saveError)
        }
      }

      return NextResponse.json({
        pulls: transformedPulls,
        repository: repository
          ? {
              id: repository.id,
              name: repository.name,
              fullName: repository.fullName,
              url: repository.url,
              prScanningEnabled: repository.prScanningEnabled,
            }
          : null,
        total: transformedPulls.length,
        state,
        fetchedAt: new Date().toISOString(),
      })
    } catch (fetchError: any) {
      console.error('❌ Error fetching pull requests from GitHub:', fetchError)

      // Provide specific error messages
      if (fetchError.message?.includes('installation token')) {
        return NextResponse.json(
          {
            error: 'Failed to get GitHub access token',
            pulls: [],
          },
          { status: 401 },
        )
      }

      if (fetchError.message?.includes('404')) {
        return NextResponse.json(
          {
            error: `Repository ${owner}/${repo} not found or not accessible`,
            pulls: [],
          },
          { status: 404 },
        )
      }

      return NextResponse.json(
        {
          error: 'Failed to fetch pull requests from GitHub',
          pulls: [],
        },
        { status: 500 },
      )
    }
  } catch (error) {
    console.error(`❌ [API] Error in pull requests endpoint for ${owner}/${repo}:`, error)
    return NextResponse.json(
      {
        error: 'Failed to fetch pull requests',
      },
      { status: 500 },
    )
  }
}
