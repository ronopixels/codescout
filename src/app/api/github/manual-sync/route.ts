import { auth } from '@/lib/auth'
import { getGitHubApp } from '@/lib/github-app'
import { NextRequest, NextResponse } from 'next/server'
import { GitHubDatabaseService } from '@/lib/db/github-db'

/**
 * Manual GitHub App Installation Sync
 *
 * This endpoint manually checks for GitHub App installations
 * and syncs them to the database. Useful for localhost development
 * when the callback URL doesn't work properly.
 *
 * POST /api/github/manual-sync
 * Body: { organizationId: string }
 */
export async function POST(request: NextRequest) {
  console.log('🔄 [API] Manual GitHub App Installation Sync')

  try {
    // Get user session
    const session = await auth()
    const userId = session?.user?.id

    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Get organization ID from request body
    const { organizationId } = await request.json()

    if (!organizationId) {
      return NextResponse.json({ error: 'Organization ID is required' }, { status: 400 })
    }

    // Verify user access to organization
    const userMember = await GitHubDatabaseService.getUserOrganizationMember(userId, organizationId)
    if (!userMember) {
      console.warn(`❌ User ${userId} denied access to organization: ${organizationId}`)
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    console.log(`🔍 Manually syncing GitHub installations for organization: ${organizationId}`)

    try {
      const githubApp = getGitHubApp()

      // Get all installations from GitHub
      const installations = await githubApp.getInstallations()
      console.log(`📱 Found ${installations.length} GitHub App installations`)

      if (installations.length === 0) {
        return NextResponse.json({
          success: false,
          message: 'No GitHub App installations found. Please install the GitHub App first.',
          installations: [],
        })
      }

      // All installations are available to any organization (repository-level isolation)
      const availableInstallations = installations

      if (availableInstallations.length === 0) {
        return NextResponse.json({
          success: false,
          message: 'No GitHub App installations found. Please install the GitHub App first.',
          installations: [],
        })
      }

      // Log installations that are used by other organizations for debugging
      for (const installation of availableInstallations) {
        const existingIntegration = await GitHubDatabaseService.getIntegrationByInstallationId(
          installation.id.toString(),
        )

        if (existingIntegration && existingIntegration.organizationId !== organizationId) {
          console.log(
            `ℹ️  Installation ${installation.id} (${installation.account.login}) is also used by another organization`,
          )
        }
      }

      // If multiple installations are available, log them for debugging
      if (availableInstallations.length > 1) {
        console.log('📱 Multiple GitHub installations available:')
        availableInstallations.forEach((inst) => {
          console.log(`   • ${inst.id}: ${inst.account.login} (${inst.account.type})`)
        })
      }

      // Take the first available installation and link it to this organization
      const installation = availableInstallations[0]

      console.log(
        `💾 Linking installation ${installation.id} (${installation.account.login}) to organization: ${organizationId}`,
      )

      // Save the GitHub integration
      await GitHubDatabaseService.saveIntegration({
        userId,
        organizationId,
        installationId: installation.id.toString(),
        isConnected: true,
        metadata: {
          account: {
            login: installation.account.login,
            type: installation.account.type,
            avatar_url: installation.account.avatar_url,
          },
          installedAt: new Date().toISOString(),
          permissions: installation.permissions,
          repository_selection: installation.repository_selection,
          syncMethod: 'manual',
        },
      })

      return NextResponse.json({
        success: true,
        message: `Successfully linked GitHub App installation from ${installation.account.login}`,
        installation: {
          id: installation.id,
          account: installation.account.login,
          type: installation.account.type,
        },
      })
    } catch (githubError) {
      console.error('❌ GitHub API error:', githubError)
      return NextResponse.json(
        {
          success: false,
          error: 'Failed to fetch GitHub App installations',
          message: 'Please check your GitHub App configuration and try again.',
        },
        { status: 500 },
      )
    }
  } catch (error) {
    console.error('❌ Manual sync error:', error)
    return NextResponse.json(
      {
        success: false,
        error: 'Manual sync failed',
        message: 'An unexpected error occurred during manual sync.',
      },
      { status: 500 },
    )
  }
}
