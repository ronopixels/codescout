import { auth } from '@/lib/auth'
import { getGitHubApp } from '@/lib/github-app'
import { NextRequest, NextResponse } from 'next/server'
import { GitHubDatabaseService } from '@/lib/db/github-db'

export async function POST(request: NextRequest) {
  try {
    // Get user session
    const session = await auth()
    const userId = session?.user?.id

    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Extract organization ID from request body
    const body = await request.json()
    const organizationId = body.organizationId

    if (!organizationId) {
      return NextResponse.json({ error: 'Organization ID is required' }, { status: 400 })
    }

    // Verify user access to organization
    const userMember = await GitHubDatabaseService.getUserOrganizationMember(userId, organizationId)
    if (!userMember) {
      console.warn(`❌ User ${userId} denied access to organization: ${organizationId}`)
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    try {
      const githubApp = getGitHubApp()

      // Get all installations from GitHub
      const installations = await githubApp.getInstallations()

      // Find any available installation (all installations are available to any organization)
      let matchedInstallation = null

      for (const installation of installations) {
        console.log(`Found installation for: ${installation.account.login}`)

        // Log if installation is used by other organizations for debugging
        const existingIntegration = await GitHubDatabaseService.getIntegrationByInstallationId(
          installation.id.toString(),
        )

        if (existingIntegration && existingIntegration.organizationId !== organizationId) {
          console.log(
            `ℹ️  Installation ${installation.id} (${installation.account.login}) is also used by another organization`,
          )
        }

        // Use the first installation (could be enhanced to allow user selection)
        matchedInstallation = installation
        console.log(
          `✅ Installation ${installation.id} (${installation.account.login}) is available for organization: ${organizationId}`,
        )
        break
      }

      if (matchedInstallation) {
        // Save the installation to database
        await GitHubDatabaseService.saveIntegration({
          userId,
          organizationId,
          installationId: matchedInstallation.id.toString(),
          isConnected: true,
          metadata: {
            account: {
              login: matchedInstallation.account.login,
              type: matchedInstallation.account.type,
              avatar_url: matchedInstallation.account.avatar_url,
            },
            installedAt: new Date().toISOString(),
            repositorySelection: matchedInstallation.repository_selection,
            permissions: matchedInstallation.permissions,
          },
        })

        // Get installation token to fetch repositories
        const tokenData = await githubApp.getInstallationAccessToken(matchedInstallation.id.toString())

        if (tokenData.token) {
          // Fetch repositories
          const reposData = await githubApp.getInstallationRepositories(tokenData.token)

          if (reposData.repositories) {
            // Save repositories
            for (const repo of reposData.repositories) {
              await GitHubDatabaseService.saveRepository(organizationId, {
                externalId: repo.id.toString(),
                name: repo.name,
                fullName: repo.full_name,
                url: repo.html_url,
                defaultBranch: repo.default_branch || 'main',
                visibility: repo.private ? 'private' : 'public',
                description: repo.description,
                prScanningEnabled: true,
              })
            }
          }
        }

        return NextResponse.json({
          success: true,
          installation: {
            id: matchedInstallation.id,
            account: matchedInstallation.account.login,
          },
        })
      }

      return NextResponse.json({
        success: false,
        message: 'No matching GitHub App installation found',
      })
    } catch (appError: any) {
      // Handle GitHub App configuration errors
      if (appError.message?.includes('GitHub App credentials not configured')) {
        return NextResponse.json({
          success: false,
          message: 'GitHub App is not configured',
        })
      }
      throw appError
    }
  } catch (error) {
    console.error('Sync installation error:', error)
    return NextResponse.json({ error: 'Failed to sync installation' }, { status: 500 })
  }
}
