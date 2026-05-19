import { auth } from '@/lib/auth'
import { NextRequest, NextResponse } from 'next/server'
import { GitHubDatabaseService } from '@/lib/db/github-db'

/**
 * GitHub App Installation Callback Handler
 *
 * This endpoint handles the callback after GitHub App installation
 * URL: /api/github/callback
 *
 * Query Parameters from GitHub:
 * - installation_id: GitHub App installation ID
 * - setup_action: 'install' or 'update'
 * - code: Authorization code (optional)
 * - state: State parameter (optional)
 */
export async function GET(request: NextRequest) {
  console.log('🎯 [API] GitHub App Installation Callback')

  try {
    // Get user session
    const session = await auth()
    const userId = session?.user?.id

    if (!userId) {
      console.warn('❌ Unauthorized access to GitHub callback')
      return NextResponse.redirect(new URL('/login?error=unauthorized', request.url))
    }

    // Extract parameters from URL
    const { searchParams } = new URL(request.url)
    const installationId = searchParams.get('installation_id')
    const setupAction = searchParams.get('setup_action')
    const code = searchParams.get('code')
    const organizationId = searchParams.get('state') // We can pass organization ID as state

    console.log('📋 GitHub App Callback Parameters:', {
      installationId,
      setupAction,
      code,
      organizationId,
      userId,
    })

    if (!installationId) {
      console.warn('❌ Missing installation_id in GitHub callback')
      return NextResponse.redirect(new URL('/dashboard/integrations?error=missing_installation_id', request.url))
    }

    // If we don't have organizationId in state, try to get user's current organization
    let targetOrgId = organizationId
    if (!targetOrgId) {
      // Get user's current organization from localStorage or cookie
      // For now, get all user organizations and let user choose
      const userOrgs = await GitHubDatabaseService.getUserOrganizations(userId)
      if (userOrgs.length > 0) {
        // Try to get the current organization from the referrer or use the first one
        targetOrgId = userOrgs[0].id
        console.log(`📋 Using user's first organization: ${targetOrgId}`)
        console.log(`💡 Available organizations: ${userOrgs.map((org) => org.name).join(', ')}`)
      } else {
        console.warn('❌ No organizations found for user')
        return NextResponse.redirect(new URL('/dashboard/integrations?error=no_organization', request.url))
      }
    }

    // Verify user has access to the target organization
    const userMember = await GitHubDatabaseService.getUserOrganizationMember(userId, targetOrgId)
    if (!userMember) {
      console.warn(`❌ User ${userId} denied access to organization: ${targetOrgId}`)
      return NextResponse.redirect(new URL('/dashboard/integrations?error=access_denied', request.url))
    }

    try {
      // Save the GitHub integration
      await GitHubDatabaseService.saveIntegration({
        userId,
        organizationId: targetOrgId,
        installationId: installationId,
        isConnected: true,
        metadata: {
          setupAction,
          installedAt: new Date().toISOString(),
          callbackData: {
            code,
            installationId,
            setupAction,
          },
        },
      })

      console.log(`✅ GitHub App installation ${installationId} saved for organization: ${targetOrgId}`)

      // Redirect to integrations page with success message
      const successUrl = new URL('/dashboard/integrations', request.url)
      successUrl.searchParams.set('github_connected', 'true')
      successUrl.searchParams.set('installation_id', installationId)
      successUrl.searchParams.set('action', setupAction || 'install')

      return NextResponse.redirect(successUrl)
    } catch (saveError) {
      console.error('❌ Error saving GitHub integration:', saveError)

      // Check if it's a duplicate installation error
      if (saveError instanceof Error && saveError.message.includes('already connected')) {
        const errorUrl = new URL('/dashboard/integrations', request.url)
        errorUrl.searchParams.set('error', 'duplicate_installation')
        errorUrl.searchParams.set('message', encodeURIComponent(saveError.message))
        return NextResponse.redirect(errorUrl)
      }

      // General error
      return NextResponse.redirect(new URL('/dashboard/integrations?error=save_failed', request.url))
    }
  } catch (error) {
    console.error('❌ GitHub callback error:', error)
    return NextResponse.redirect(new URL('/dashboard/integrations?error=callback_failed', request.url))
  }
}
