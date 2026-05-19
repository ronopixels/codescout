import { auth } from '@/lib/auth'
import { getGitHubApp } from '@/lib/github-app'
import { NextRequest, NextResponse } from 'next/server'
import { GitHubDatabaseService } from '@/lib/db/github-db'

/**
 * GET /api/github/installations
 * Get GitHub App installations for an organization
 *
 * Query Parameters:
 * - organizationId: Required organization ID
 *
 * Returns:
 * - installations: Array of installation data
 */
export async function GET(request: NextRequest) {
  console.log('🎯 [API] GET /api/github/installations')

  try {
    // Authentication check
    const session = await auth()
    const userId = session?.user?.id

    if (!userId) {
      console.warn('❌ Unauthorized access attempt to installations endpoint')
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Extract and validate parameters
    const { searchParams } = new URL(request.url)
    const organizationId = searchParams.get('organizationId')

    if (!organizationId) {
      console.warn('❌ Missing organizationId parameter')
      return NextResponse.json({ error: 'Organization ID is required' }, { status: 400 })
    }

    console.log(`🔍 Checking installations for organization: ${organizationId}`)

    // Verify user access to organization
    const userMember = await GitHubDatabaseService.getUserOrganizationMember(userId, organizationId)
    if (!userMember) {
      console.warn(`❌ User ${userId} denied access to organization: ${organizationId}`)
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    // Check for stored integration first
    const integration = await GitHubDatabaseService.getIntegration(organizationId)
    if (integration?.installationId) {
      console.log(`✅ Found stored integration for organization: ${organizationId}`)
      return NextResponse.json({
        installations: [
          {
            id: integration.installationId,
            account: (integration.metadata as any)?.account || {},
            permissions: (integration.metadata as any)?.permissions || {},
            repository_selection: (integration.metadata as any)?.repository_selection || 'all',
            isConnected: integration.isConnected,
          },
        ],
        fromCache: true,
      })
    }

    // Fetch installations from GitHub
    try {
      console.log('📱 Fetching installations from GitHub App')
      const githubApp = getGitHubApp()
      const installations = await githubApp.getInstallations()

      console.log(`📱 Found ${installations.length} GitHub App installations`)

      // Filter installations that should be available to this organization
      // In organization-isolated mode, we should be more selective about which installations to save
      const availableInstallations = []

      for (const installation of installations) {
        // Allow all installations to be available to any organization
        // Organization isolation is enforced at the repository level
        availableInstallations.push(installation)

        // Log if installation is used by other organizations for debugging
        const existingIntegration = await GitHubDatabaseService.getIntegrationByInstallationId(
          installation.id.toString(),
        )

        if (existingIntegration && existingIntegration.organizationId !== organizationId) {
          console.log(
            `ℹ️  Installation ${installation.id} (${installation.account.login}) is also used by another organization`,
          )
        }
      }

      console.log(`📱 ${availableInstallations.length} installations available for organization: ${organizationId}`)

      // Note: In organization-isolated architecture, each org should install the GitHub App separately
      // This ensures proper data isolation and billing separation
      return NextResponse.json({
        installations: availableInstallations,
        fromCache: false,
        message:
          availableInstallations.length === 0
            ? 'No GitHub App installations found. Please install the CodeScout GitHub App for this organization.'
            : undefined,
      })
    } catch (appError: any) {
      console.error('❌ GitHub App error:', appError)

      // Provide specific error messages
      if (appError.message?.includes('credentials not configured')) {
        return NextResponse.json(
          {
            error: 'GitHub App not configured',
            installations: [],
          },
          { status: 500 },
        )
      }

      return NextResponse.json(
        {
          error: 'Failed to fetch installations from GitHub',
          installations: [],
        },
        { status: 500 },
      )
    }
  } catch (error) {
    console.error('❌ [API] Error in installations endpoint:', error)
    return NextResponse.json(
      {
        error: 'Failed to fetch GitHub installations',
      },
      { status: 500 },
    )
  }
}
