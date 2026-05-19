import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { NextRequest, NextResponse } from 'next/server'
import { GitHubDatabaseService } from '@/lib/db/github-db'
import { getGitHubApp } from '@/lib/github-app'

export async function POST(request: NextRequest) {
  console.log('🎯 [API] POST /api/github/sync/pull-requests')

  try {
    const session = await auth()
    const userId = session?.user?.id

    if (!userId) {
      console.warn('❌ Unauthorized access attempt to sync pull requests endpoint')
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { repositories, organizationId } = body // Array of repository names and organization ID

    if (!organizationId) {
      console.warn('❌ Missing organizationId parameter')
      return NextResponse.json({ error: 'Organization ID is required' }, { status: 400 })
    }

    console.log(`📋 Syncing pull requests for organization: ${organizationId}`)

    // Verify user access to organization
    const userMember = await GitHubDatabaseService.getUserOrganizationMember(userId, organizationId)
    if (!userMember) {
      console.warn(`❌ User ${userId} denied access to organization: ${organizationId}`)
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    // Get integration info
    const integration = await GitHubDatabaseService.getIntegration(organizationId)
    if (!integration?.installationId) {
      console.warn(`❌ No GitHub integration found for organization: ${organizationId}`)
      return NextResponse.json({ error: 'GitHub App not installed' }, { status: 404 })
    }

    // Use centralized GitHub App service
    const githubApp = getGitHubApp()
    const tokenData = await githubApp.getInstallationAccessToken(integration.installationId)

    const allPullRequests = []
    let totalSynced = 0

    // Fetch PRs for each repository
    for (const repoFullName of repositories || []) {
      try {
        const [owner, repo] = repoFullName.split('/')
        console.log(`📋 Syncing PRs for repository: ${owner}/${repo}`)

        // Find the repository in database
        const repository = await prisma.repository.findFirst({
          where: {
            fullName: repoFullName,
            organizationId,
          },
        })

        if (!repository) {
          console.warn(`❌ Repository ${repoFullName} not found in database`)
          continue
        }

        // Fetch pull requests using centralized service
        const pullRequestsData = await githubApp.getAllPullRequests(tokenData.token, owner, repo, 'all')
        console.log(`✅ Found ${pullRequestsData.length} pull requests for ${owner}/${repo}`)

        // Save each PR to database
        for (const pr of pullRequestsData) {
          try {
            const savedPR = await GitHubDatabaseService.savePullRequest(repository.id, {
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

            allPullRequests.push(savedPR)
            totalSynced++
          } catch (saveError) {
            console.error(`❌ Error saving PR #${pr.number} for ${repoFullName}:`, saveError)
          }
        }
      } catch (error) {
        console.error(`❌ Error syncing PRs for ${repoFullName}:`, error)
      }
    }

    console.log(`✅ Successfully synced ${totalSynced} pull requests`)

    return NextResponse.json({
      success: true,
      count: totalSynced,
      pullRequests: allPullRequests,
      syncedAt: new Date().toISOString(),
    })
  } catch (error) {
    console.error('❌ Error syncing pull requests:', error)
    return NextResponse.json({ error: 'Failed to sync pull requests' }, { status: 500 })
  }
}

export async function GET(request: NextRequest) {
  console.log('🎯 [API] GET /api/github/sync/pull-requests')

  try {
    const session = await auth()
    const userId = session?.user?.id

    if (!userId) {
      console.warn('❌ Unauthorized access attempt to sync pull requests endpoint')
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Extract organization ID from query parameters
    const { searchParams } = new URL(request.url)
    const organizationId = searchParams.get('organizationId')

    if (!organizationId) {
      console.warn('❌ Missing organizationId parameter')
      return NextResponse.json({ error: 'Organization ID is required' }, { status: 400 })
    }

    // Verify user access to organization
    const userMember = await GitHubDatabaseService.getUserOrganizationMember(userId, organizationId)
    if (!userMember) {
      console.warn(`❌ User ${userId} denied access to organization: ${organizationId}`)
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    // Get stored pull requests from database
    const pullRequests = await GitHubDatabaseService.getPullRequests(organizationId)

    console.log(`✅ Retrieved ${pullRequests.length} pull requests for organization: ${organizationId}`)

    return NextResponse.json({
      pullRequests,
      lastSyncedAt: pullRequests[0]?.lastSyncedAt || null,
      count: pullRequests.length,
    })
  } catch (error) {
    console.error('❌ Error fetching pull requests:', error)
    return NextResponse.json({ error: 'Failed to fetch pull requests' }, { status: 500 })
  }
}
