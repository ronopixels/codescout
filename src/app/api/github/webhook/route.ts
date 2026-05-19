import { prisma } from '@/lib/prisma'
import { getGitHubApp } from '@/lib/github-app'
import { NextRequest, NextResponse } from 'next/server'
import { GitHubDatabaseService } from '@/lib/db/github-db'

const WEBHOOK_SECRET = process.env.GITHUB_APP_WEBHOOK_SECRET || ''

/**
 * POST /api/github/webhook
 * GitHub App webhook endpoint for processing GitHub events
 *
 * Supported Events:
 * - installation: App installation/uninstallation
 * - installation_repositories: Repository access changes
 * - pull_request: PR opened/updated/closed
 * - push: Code pushed to repository
 * - repository: Repository changes
 *
 * Security:
 * - Validates webhook signatures
 * - Processes events asynchronously where possible
 * - Stores webhook events for audit trail
 */
export async function POST(request: NextRequest) {
  const startTime = Date.now()
  console.log('🎯 [WEBHOOK] GitHub webhook received')

  try {
    // Extract webhook headers
    const signature = request.headers.get('x-hub-signature-256')
    const event = request.headers.get('x-github-event')
    const deliveryId = request.headers.get('x-github-delivery')

    if (!signature || !event || !deliveryId) {
      console.warn('❌ Missing required webhook headers')
      return NextResponse.json({ error: 'Missing required headers' }, { status: 400 })
    }

    console.log(`📨 Processing webhook: ${event} (delivery: ${deliveryId})`)

    const body = await request.text()

    // Verify webhook signature for security
    if (WEBHOOK_SECRET) {
      const githubApp = getGitHubApp()
      if (!githubApp.verifyWebhookSignature(body, signature, WEBHOOK_SECRET)) {
        console.warn('❌ Invalid webhook signature')
        return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
      }
    } else {
      console.warn('⚠️  Webhook secret not configured - signatures not verified')
    }

    let payload
    try {
      payload = JSON.parse(body)
    } catch (parseError) {
      console.error('❌ Failed to parse webhook payload:', parseError)
      return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 })
    }

    // Store webhook event for audit trail (async, don't block response)
    const logWebhookEvent = async () => {
      try {
        await prisma.webhookEvent.create({
          data: {
            vendor: 'github',
            eventType: event,
            deliveryId,
            payload: payload,
            processedAt: new Date(),
            signature,
          },
        })
      } catch (logError) {
        console.warn('⚠️  Failed to log webhook event:', logError)
      }
    }

    // Handle installation events
    if (event === 'installation') {
      await handleInstallationEvent(payload, deliveryId)
    }
    // Handle installation repository events
    else if (event === 'installation_repositories') {
      await handleInstallationRepositoriesEvent(payload, deliveryId)
    }
    // Handle pull request events
    else if (event === 'pull_request') {
      await handlePullRequestEvent(payload, deliveryId)
    }
    // Handle push events
    else if (event === 'push') {
      await handlePushEvent(payload, deliveryId)
    }
    // Handle repository events
    else if (event === 'repository') {
      await handleRepositoryEvent(payload, deliveryId)
    } else {
      console.log(`ℹ️  Unhandled webhook event: ${event}`)
    }

    // Log the event asynchronously
    logWebhookEvent().catch(console.error)

    const processingTime = Date.now() - startTime
    console.log(`✅ [WEBHOOK] Event ${event} processed successfully in ${processingTime}ms`)

    return NextResponse.json({
      success: true,
      event,
      deliveryId,
      processingTime,
    })
  } catch (error) {
    const processingTime = Date.now() - startTime
    console.error('❌ [WEBHOOK] Error processing webhook:', error)

    return NextResponse.json(
      {
        error: 'Webhook processing failed',
        processingTime,
      },
      { status: 500 },
    )
  }
}

/**
 * Handle GitHub App installation events
 */
async function handleInstallationEvent(payload: any, deliveryId: string) {
  const { action, installation, sender } = payload

  console.log(`🏗️  Installation ${action} for ${installation.account.login} by ${sender.login}`)

  if (action === 'created') {
    try {
      // Try to find organization by account name matching
      const org = await prisma.organization.findFirst({
        where: {
          OR: [
            { slug: installation.account.login.toLowerCase() },
            { name: { contains: installation.account.login, mode: 'insensitive' } },
          ],
        },
        include: {
          members: {
            where: { role: 'owner', status: 'active' },
            take: 1,
          },
        },
      })

      if (org && org.members.length > 0) {
        // Create integration directly
        await GitHubDatabaseService.saveIntegration({
          userId: org.members[0].userId,
          organizationId: org.id,
          installationId: installation.id.toString(),
          isConnected: true,
          metadata: {
            account: {
              login: installation.account.login,
              type: installation.account.type,
              avatar_url: installation.account.avatar_url,
            },
            sender: {
              login: sender.login,
              type: sender.type,
            },
            installedAt: new Date().toISOString(),
            permissions: installation.permissions,
            repository_selection: installation.repository_selection,
          },
        })

        console.log(`✅ Integration created for organization: ${org.name}`)
      } else {
        // Store installation metadata for later association
        try {
          await prisma.githubInstallationTemp.upsert({
            where: {
              installationId: installation.id.toString(),
            },
            update: {
              accountLogin: installation.account.login,
              accountType: installation.account.type,
              installedAt: new Date(),
              metadata: {
                sender: sender.login,
                repository_selection: installation.repository_selection,
                permissions: installation.permissions,
              },
            },
            create: {
              installationId: installation.id.toString(),
              accountLogin: installation.account.login,
              accountType: installation.account.type,
              installedAt: new Date(),
              metadata: {
                sender: sender.login,
                repository_selection: installation.repository_selection,
                permissions: installation.permissions,
              },
            },
          })

          console.log(`💾 Installation metadata stored temporarily for: ${installation.account.login}`)
        } catch (tempError) {
          console.warn('⚠️  Failed to store temporary installation data:', tempError)
        }
      }
    } catch (error) {
      console.error('❌ Error processing installation created event:', error)
    }
  } else if (action === 'deleted') {
    try {
      // Find and remove the integration
      const integration = await prisma.integration.findFirst({
        where: {
          vendor: 'github',
          installationId: installation.id.toString(),
        },
      })

      if (integration) {
        await GitHubDatabaseService.removeIntegration(integration.organizationId)
        console.log(`✅ Integration removed for installation: ${installation.id}`)
      } else {
        console.log(`ℹ️  No integration found for deleted installation: ${installation.id}`)
      }

      // Clean up temporary installation data
      try {
        await prisma.githubInstallationTemp.delete({
          where: {
            installationId: installation.id.toString(),
          },
        })
      } catch (tempError) {
        // Ignore if temp record doesn't exist
      }
    } catch (error) {
      console.error('❌ Error processing installation deleted event:', error)
    }
  } else if (action === 'suspend' || action === 'unsuspend') {
    try {
      // Update integration status
      const integration = await prisma.integration.findFirst({
        where: {
          vendor: 'github',
          installationId: installation.id.toString(),
        },
      })

      if (integration) {
        await prisma.integration.update({
          where: { id: integration.id },
          data: {
            isConnected: action === 'unsuspend',
            metadata: {
              ...integration.metadata,
              suspended: action === 'suspend',
              suspendedAt: action === 'suspend' ? new Date().toISOString() : null,
            },
          },
        })

        console.log(`✅ Integration ${action}ed for installation: ${installation.id}`)
      }
    } catch (error) {
      console.error(`❌ Error processing installation ${action} event:`, error)
    }
  }
}

/**
 * Handle installation repository events
 */
async function handleInstallationRepositoriesEvent(payload: any, deliveryId: string) {
  const { action, installation, repositories_added, repositories_removed } = payload

  console.log(`📚 Repositories ${action} for installation ${installation.id}`)

  try {
    // Find the integration for this installation
    const integration = await prisma.integration.findFirst({
      where: {
        vendor: 'github',
        installationId: installation.id.toString(),
      },
    })

    if (!integration) {
      console.warn(`⚠️  No integration found for installation: ${installation.id}`)
      return
    }

    if (action === 'added' && repositories_added?.length > 0) {
      console.log(`➕ Adding ${repositories_added.length} repositories`)

      for (const repo of repositories_added) {
        try {
          await GitHubDatabaseService.saveRepository(integration.organizationId, {
            externalId: repo.id.toString(),
            name: repo.name,
            fullName: repo.full_name,
            url: repo.html_url,
            defaultBranch: repo.default_branch || 'main',
            visibility: repo.private ? 'private' : 'public',
            description: repo.description || '',
            prScanningEnabled: true,
          })
          console.log(`✅ Added repository: ${repo.full_name}`)
        } catch (repoError) {
          console.error(`❌ Failed to add repository ${repo.full_name}:`, repoError)
        }
      }
    }

    if (action === 'removed' && repositories_removed?.length > 0) {
      console.log(`➖ Removing ${repositories_removed.length} repositories`)

      for (const repo of repositories_removed) {
        try {
          // Remove repository and all related data
          await prisma.repository.deleteMany({
            where: {
              organizationId: integration.organizationId,
              externalId: repo.id.toString(),
            },
          })
          console.log(`✅ Removed repository: ${repo.full_name}`)
        } catch (repoError) {
          console.error(`❌ Failed to remove repository ${repo.full_name}:`, repoError)
        }
      }
    }
  } catch (error) {
    console.error('❌ Error processing installation repositories event:', error)
  }
}

/**
 * Handle pull request events - triggers security scanning
 */
async function handlePullRequestEvent(payload: any, deliveryId: string) {
  const { action, pull_request, repository, installation } = payload

  console.log(`📋 Pull request ${action} in ${repository.full_name}: #${pull_request.number}`)

  // Only process events that might need security scanning
  if (!['opened', 'synchronize', 'reopened'].includes(action)) {
    console.log(`ℹ️  Skipping PR action: ${action}`)
    return
  }

  try {
    // Find the integration and repository
    const integration = await prisma.integration.findFirst({
      where: {
        vendor: 'github',
        installationId: installation.id.toString(),
      },
    })

    if (!integration) {
      console.warn(`⚠️  No integration found for installation: ${installation.id}`)
      return
    }

    const dbRepo = await GitHubDatabaseService.getRepositoryByFullName(integration.organizationId, repository.full_name)

    if (!dbRepo?.prScanningEnabled) {
      console.log(`ℹ️  PR scanning disabled for repository: ${repository.full_name}`)
      return
    }

    // Save the pull request to database
    if (dbRepo) {
      await GitHubDatabaseService.savePullRequest(dbRepo.id, {
        externalId: pull_request.id.toString(),
        number: pull_request.number,
        title: pull_request.title,
        state: pull_request.state,
        authorUsername: pull_request.user?.login,
        authorAvatar: pull_request.user?.avatar_url,
        url: pull_request.html_url,
        description: pull_request.body,
        headRef: pull_request.head?.ref,
        baseRef: pull_request.base?.ref,
        headSha: pull_request.head?.sha,
        githubCreatedAt: new Date(pull_request.created_at),
        githubUpdatedAt: new Date(pull_request.updated_at),
      })
    }

    // Trigger security scan asynchronously
    triggerSecurityScan({
      pullRequest: pull_request,
      repository: repository,
      integration: integration,
      organizationId: integration.organizationId,
    }).catch((error) => {
      console.error('❌ Security scan failed:', error)
    })
  } catch (error) {
    console.error('❌ Error processing pull request event:', error)
  }
}

/**
 * Handle push events
 */
async function handlePushEvent(payload: any, deliveryId: string) {
  const { ref, repository, installation, commits } = payload

  console.log(`🚀 Push to ${repository.full_name}:${ref} (${commits?.length || 0} commits)`)

  // Only process pushes to main/master branches for now
  const branch = ref.replace('refs/heads/', '')
  if (!['main', 'master', 'develop'].includes(branch)) {
    console.log(`ℹ️  Skipping push to branch: ${branch}`)
    return
  }

  try {
    // Find the integration
    const integration = await prisma.integration.findFirst({
      where: {
        vendor: 'github',
        installationId: installation.id.toString(),
      },
    })

    if (!integration) {
      console.warn(`⚠️  No integration found for installation: ${installation.id}`)
      return
    }

    // Update repository last activity
    await prisma.repository.updateMany({
      where: {
        organizationId: integration.organizationId,
        fullName: repository.full_name,
      },
      data: {
        lastSyncedAt: new Date(),
        updatedAt: new Date(),
      },
    })

    console.log(`✅ Updated repository activity for: ${repository.full_name}`)
  } catch (error) {
    console.error('❌ Error processing push event:', error)
  }
}

/**
 * Handle repository events
 */
async function handleRepositoryEvent(payload: any, deliveryId: string) {
  const { action, repository, installation } = payload

  console.log(`📁 Repository ${action}: ${repository.full_name}`)

  try {
    // Find the integration
    const integration = await prisma.integration.findFirst({
      where: {
        vendor: 'github',
        installationId: installation.id.toString(),
      },
    })

    if (!integration) {
      console.warn(`⚠️  No integration found for installation: ${installation.id}`)
      return
    }

    if (action === 'deleted') {
      // Remove repository from database
      await prisma.repository.deleteMany({
        where: {
          organizationId: integration.organizationId,
          fullName: repository.full_name,
        },
      })
      console.log(`✅ Removed repository from database: ${repository.full_name}`)
    } else if (action === 'renamed') {
      // Update repository name
      await prisma.repository.updateMany({
        where: {
          organizationId: integration.organizationId,
          externalId: repository.id.toString(),
        },
        data: {
          name: repository.name,
          fullName: repository.full_name,
          url: repository.html_url,
          updatedAt: new Date(),
        },
      })
      console.log(`✅ Updated repository name: ${repository.full_name}`)
    }
  } catch (error) {
    console.error('❌ Error processing repository event:', error)
  }
}

/**
 * Trigger security scan for pull request (placeholder for CodeScout integration)
 */
async function triggerSecurityScan(data: {
  pullRequest: any
  repository: any
  integration: any
  organizationId: string
}) {
  console.log(`🔍 Triggering security scan for PR #${data.pullRequest.number} in ${data.repository.full_name}`)

  try {
    // This would integrate with your CodeScout service
    // For now, we'll create a placeholder check run

    const githubApp = getGitHubApp()
    const tokenData = await githubApp.getInstallationAccessToken(data.integration.installationId)

    // Create a GitHub Check Run
    const checkRun = await githubApp.createCheckRun(
      tokenData.token,
      data.repository.owner.login,
      data.repository.name,
      {
        name: 'CodeScout Security Scan',
        head_sha: data.pullRequest.head.sha,
        status: 'in_progress',
        output: {
          title: 'Security scan in progress...',
          summary: 'CodeScout is analyzing your code for security vulnerabilities.',
        },
      },
    )

    console.log(`✅ Security scan check run created: ${checkRun.id}`)

    // TODO: Implement actual security scanning logic here
    // This could involve:
    // 1. Downloading the PR diff
    // 2. Running security analysis
    // 3. Updating the check run with results
  } catch (error) {
    console.error('❌ Failed to trigger security scan:', error)
  }
}
