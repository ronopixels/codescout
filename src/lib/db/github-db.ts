import { prisma } from '@/lib/prisma'
import { Integration, Repository, PullRequest, Prisma, OrganizationMember } from '@prisma/client'

// Type definitions for better type safety
export interface IntegrationData {
  userId: string
  organizationId: string
  installationId: string
  isConnected: boolean
  metadata?: any
  webhookSecret?: string
  permissions?: any
}

export interface RepositoryData {
  externalId: string
  name: string
  fullName: string
  url: string
  defaultBranch: string
  visibility?: string
  description?: string
  prScanningEnabled?: boolean
}

export interface PullRequestData {
  externalId: string
  number: number
  title: string
  state: string
  authorUsername?: string
  authorAvatar?: string
  url: string
  description?: string
  headRef?: string
  baseRef?: string
  headSha?: string
  githubCreatedAt?: Date
  githubUpdatedAt?: Date
}

/**
 * Comprehensive database service for GitHub integrations
 * Handles all database operations with organization-scoped access
 */
export class GitHubDatabaseService {
  // ===== INTEGRATION MANAGEMENT =====

  /**
   * Get GitHub integration for an organization
   * @param organizationId Organization ID
   * @returns Promise<Integration | null> Integration record or null
   */
  static async getIntegration(organizationId: string): Promise<Integration | null> {
    console.log('🔍 Getting GitHub integration for organization:', organizationId)

    try {
      const integration = await prisma.integration.findUnique({
        where: {
          organizationId_vendor: {
            organizationId,
            vendor: 'github',
          },
        },
        include: {
          repositories: {
            orderBy: { updatedAt: 'desc' },
            take: 5, // Include first 5 repositories for quick preview
          },
        },
      })

      if (integration) {
        console.log(`✅ Found GitHub integration for organization: ${organizationId}`)
      } else {
        console.log(`ℹ️  No GitHub integration found for organization: ${organizationId}`)
      }

      return integration
    } catch (error) {
      console.error('❌ Error getting integration:', error)
      throw error
    }
  }

  /**
   * Get GitHub integration by installation ID (used for organization isolation checks)
   * @param installationId GitHub App installation ID
   * @returns Promise<Integration | null> Integration record or null
   */
  static async getIntegrationByInstallationId(installationId: string): Promise<Integration | null> {
    console.log('🔍 Getting GitHub integration by installation ID:', installationId)

    try {
      const integration = await prisma.integration.findFirst({
        where: {
          vendor: 'github',
          installationId,
        },
        include: {
          organization: {
            select: { id: true, name: true },
          },
        },
      })

      if (integration) {
        console.log(
          `✅ Found GitHub integration for installation ${installationId} linked to organization: ${integration.organization.name}`,
        )
      } else {
        console.log(`ℹ️  No GitHub integration found for installation: ${installationId}`)
      }

      return integration
    } catch (error) {
      console.error('❌ Error getting integration by installation ID:', error)
      throw error
    }
  }

  /**
   * Save or update GitHub integration for an organization
   * @param data Integration data
   * @returns Promise<Integration> Saved integration
   */
  static async saveIntegration(data: IntegrationData): Promise<Integration> {
    console.log('💾 Saving GitHub integration for organization:', data.organizationId)

    try {
      // Allow same GitHub installation to be linked to multiple organizations
      // Organization isolation is enforced at the repository level, not installation level
      if (data.installationId) {
        const existingIntegrations = await prisma.integration.findMany({
          where: {
            vendor: 'github',
            installationId: data.installationId,
            organizationId: { not: data.organizationId },
          },
          include: {
            organization: { select: { name: true } },
          },
        })

        if (existingIntegrations.length > 0) {
          console.log(
            `ℹ️  Installation ${data.installationId} is also linked to ${existingIntegrations.length} other organization(s): ${existingIntegrations.map((i) => i.organization.name).join(', ')}`,
          )
          console.log(
            '✅ Allowing multiple organizations to use the same GitHub installation (repository-level isolation)',
          )
        }
      }
      const integration = await prisma.integration.upsert({
        where: {
          organizationId_vendor: {
            organizationId: data.organizationId,
            vendor: 'github',
          },
        },
        update: {
          installationId: data.installationId,
          isConnected: data.isConnected,
          metadata: data.metadata,
          webhookSecret: data.webhookSecret,
          permissions: data.permissions,
          updatedAt: new Date(),
        },
        create: {
          userId: data.userId,
          organizationId: data.organizationId,
          vendor: 'github',
          installationId: data.installationId,
          isConnected: data.isConnected,
          metadata: data.metadata,
          webhookSecret: data.webhookSecret,
          permissions: data.permissions,
        },
        include: {
          organization: {
            select: { name: true },
          },
        },
      })

      console.log(`✅ GitHub integration saved for organization: ${data.organizationId}`)
      return integration
    } catch (error) {
      console.error('❌ Error saving integration:', error)
      throw error
    }
  }

  /**
   * Remove GitHub integration for an organization
   * @param organizationId Organization ID
   * @returns Promise<void>
   */
  static async removeIntegration(organizationId: string): Promise<void> {
    console.log('🗑️  Removing GitHub integration for organization:', organizationId)

    try {
      await prisma.integration.delete({
        where: {
          organizationId_vendor: {
            organizationId,
            vendor: 'github',
          },
        },
      })

      console.log(`✅ GitHub integration removed for organization: ${organizationId}`)
    } catch (error) {
      console.error('❌ Error removing integration:', error)
      throw error
    }
  }

  // ===== REPOSITORY MANAGEMENT =====

  /**
   * Get all repositories for an organization
   * @param organizationId Organization ID
   * @returns Promise<Repository[]> List of repositories
   */
  static async getRepositories(organizationId: string): Promise<Repository[]> {
    console.log('📚 Getting repositories for organization:', organizationId)

    try {
      const integration = await this.getIntegration(organizationId)
      if (!integration) {
        console.log(`ℹ️  No integration found, returning empty repository list for organization: ${organizationId}`)
        return []
      }

      const repositories = await prisma.repository.findMany({
        where: {
          organizationId,
          integrationId: integration.id,
        },
        orderBy: {
          updatedAt: 'desc',
        },
        include: {
          _count: {
            select: {
              pullRequests: true,
            },
          },
        },
      })

      console.log(`✅ Found ${repositories.length} repositories for organization: ${organizationId}`)
      return repositories
    } catch (error) {
      console.error('❌ Error getting repositories:', error)
      throw error
    }
  }

  /**
   * Save or update a repository for an organization
   * @param organizationId Organization ID
   * @param repo Repository data
   * @returns Promise<Repository> Saved repository
   */
  static async saveRepository(organizationId: string, repo: RepositoryData): Promise<Repository> {
    console.log(`💾 Saving repository ${repo.fullName} for organization: ${organizationId}`)

    try {
      const integration = await this.getIntegration(organizationId)
      if (!integration) {
        throw new Error(`GitHub integration not found for organization: ${organizationId}`)
      }

      const repository = await prisma.repository.upsert({
        where: {
          integrationId_externalId: {
            integrationId: integration.id,
            externalId: repo.externalId,
          },
        },
        update: {
          name: repo.name,
          fullName: repo.fullName,
          url: repo.url,
          defaultBranch: repo.defaultBranch,
          visibility: repo.visibility,
          description: repo.description,
          prScanningEnabled: repo.prScanningEnabled ?? true,
          lastSyncedAt: new Date(),
          updatedAt: new Date(),
        },
        create: {
          integrationId: integration.id,
          organizationId,
          externalId: repo.externalId,
          name: repo.name,
          fullName: repo.fullName,
          url: repo.url,
          defaultBranch: repo.defaultBranch,
          visibility: repo.visibility,
          description: repo.description,
          prScanningEnabled: repo.prScanningEnabled ?? true,
          lastSyncedAt: new Date(),
        },
        include: {
          _count: {
            select: {
              pullRequests: true,
            },
          },
        },
      })

      console.log(`✅ Repository ${repo.fullName} saved for organization: ${organizationId}`)
      return repository
    } catch (error) {
      console.error(`❌ Error saving repository ${repo.fullName}:`, error)
      throw error
    }
  }

  /**
   * Save multiple repositories in a transaction
   * @param organizationId Organization ID
   * @param repositories Array of repository data
   * @returns Promise<Repository[]> Saved repositories
   */
  static async saveRepositories(organizationId: string, repositories: RepositoryData[]): Promise<Repository[]> {
    console.log(`💾 Bulk saving ${repositories.length} repositories for organization: ${organizationId}`)

    try {
      const savedRepositories: Repository[] = []

      // Use transaction for bulk operations
      await prisma.$transaction(async (tx) => {
        for (const repo of repositories) {
          const savedRepo = await this.saveRepository(organizationId, repo)
          savedRepositories.push(savedRepo)
        }
      })

      console.log(`✅ Bulk saved ${savedRepositories.length} repositories for organization: ${organizationId}`)
      return savedRepositories
    } catch (error) {
      console.error('❌ Error bulk saving repositories:', error)
      throw error
    }
  }

  /**
   * Get repository by full name
   * @param organizationId Organization ID
   * @param fullName Repository full name (owner/repo)
   * @returns Promise<Repository | null> Repository or null
   */
  static async getRepositoryByFullName(organizationId: string, fullName: string): Promise<Repository | null> {
    console.log(`🔍 Getting repository ${fullName} for organization: ${organizationId}`)

    try {
      const repository = await prisma.repository.findFirst({
        where: {
          organizationId,
          fullName,
        },
        include: {
          _count: {
            select: {
              pullRequests: true,
            },
          },
        },
      })

      if (repository) {
        console.log(`✅ Found repository ${fullName}`)
      } else {
        console.log(`ℹ️  Repository ${fullName} not found`)
      }

      return repository
    } catch (error) {
      console.error(`❌ Error getting repository ${fullName}:`, error)
      throw error
    }
  }

  // ===== PULL REQUEST MANAGEMENT =====

  /**
   * Get all pull requests for an organization
   * @param organizationId Organization ID
   * @param limit Optional limit for results
   * @returns Promise<PullRequest[]> List of pull requests
   */
  static async getPullRequests(organizationId: string, limit?: number): Promise<PullRequest[]> {
    console.log(`📋 Getting pull requests for organization: ${organizationId}`)

    try {
      const pullRequests = await prisma.pullRequest.findMany({
        where: {
          repository: {
            organizationId,
          },
        },
        include: {
          repository: {
            select: {
              name: true,
              fullName: true,
              url: true,
            },
          },
        },
        orderBy: {
          updatedAt: 'desc',
        },
        take: limit,
      })

      console.log(`✅ Found ${pullRequests.length} pull requests for organization: ${organizationId}`)
      return pullRequests
    } catch (error) {
      console.error('❌ Error getting pull requests:', error)
      throw error
    }
  }

  /**
   * Get pull requests for a specific repository
   * @param organizationId Organization ID
   * @param repositoryId Repository ID
   * @param state Optional state filter
   * @returns Promise<PullRequest[]> Repository pull requests
   */
  static async getPullRequestsByRepository(
    organizationId: string,
    repositoryId: string,
    state?: string,
  ): Promise<PullRequest[]> {
    console.log(`📋 Getting pull requests for repository: ${repositoryId}`)

    try {
      const pullRequests = await prisma.pullRequest.findMany({
        where: {
          repositoryId,
          repository: {
            organizationId, // Ensure organization ownership
          },
          ...(state && { state }),
        },
        include: {
          repository: {
            select: {
              name: true,
              fullName: true,
            },
          },
        },
        orderBy: {
          githubUpdatedAt: 'desc',
        },
      })

      console.log(`✅ Found ${pullRequests.length} pull requests for repository: ${repositoryId}`)
      return pullRequests
    } catch (error) {
      console.error(`❌ Error getting pull requests for repository ${repositoryId}:`, error)
      throw error
    }
  }

  /**
   * Save or update a pull request
   * @param repositoryId Repository ID
   * @param pr Pull request data
   * @returns Promise<PullRequest> Saved pull request
   */
  static async savePullRequest(repositoryId: string, pr: PullRequestData): Promise<PullRequest> {
    console.log(`💾 Saving pull request #${pr.number} for repository: ${repositoryId}`)

    try {
      const pullRequest = await prisma.pullRequest.upsert({
        where: {
          repositoryId_externalId: {
            repositoryId,
            externalId: pr.externalId,
          },
        },
        update: {
          title: pr.title,
          state: pr.state,
          authorUsername: pr.authorUsername,
          authorAvatar: pr.authorAvatar,
          url: pr.url,
          description: pr.description,
          headRef: pr.headRef,
          baseRef: pr.baseRef,
          headSha: pr.headSha,
          githubUpdatedAt: pr.githubUpdatedAt,
          lastSyncedAt: new Date(),
          updatedAt: new Date(),
        },
        create: {
          repositoryId,
          externalId: pr.externalId,
          number: pr.number,
          title: pr.title,
          state: pr.state,
          authorUsername: pr.authorUsername,
          authorAvatar: pr.authorAvatar,
          url: pr.url,
          description: pr.description,
          headRef: pr.headRef,
          baseRef: pr.baseRef,
          headSha: pr.headSha,
          githubCreatedAt: pr.githubCreatedAt,
          githubUpdatedAt: pr.githubUpdatedAt,
          lastSyncedAt: new Date(),
        },
        include: {
          repository: {
            select: {
              fullName: true,
            },
          },
        },
      })

      console.log(`✅ Pull request #${pr.number} saved for repository: ${repositoryId}`)
      return pullRequest
    } catch (error) {
      console.error(`❌ Error saving pull request #${pr.number}:`, error)
      throw error
    }
  }

  /**
   * Save multiple pull requests grouped by repository
   * @param organizationId Organization ID
   * @param pullRequests Array of pull request data with repository info
   * @returns Promise<void>
   */
  static async savePullRequests(
    organizationId: string,
    pullRequests: Array<PullRequestData & { repositoryFullName: string }>,
  ): Promise<void> {
    console.log(`💾 Bulk saving ${pullRequests.length} pull requests for organization: ${organizationId}`)

    try {
      // Group pull requests by repository
      const prsByRepo = pullRequests.reduce(
        (acc, pr) => {
          if (!acc[pr.repositoryFullName]) {
            acc[pr.repositoryFullName] = []
          }
          acc[pr.repositoryFullName].push(pr)
          return acc
        },
        {} as Record<string, (PullRequestData & { repositoryFullName: string })[]>,
      )

      // Use transaction for bulk operations
      await prisma.$transaction(async (tx) => {
        for (const [repoFullName, prs] of Object.entries(prsByRepo)) {
          // Find the repository
          const repo = await tx.repository.findFirst({
            where: {
              fullName: repoFullName,
              organizationId,
            },
          })

          if (!repo) {
            console.warn(`⚠️  Repository ${repoFullName} not found, skipping PRs`)
            continue
          }

          // Save all pull requests for this repository
          for (const pr of prs) {
            await this.savePullRequest(repo.id, pr)
          }
        }
      })

      console.log(`✅ Bulk saved pull requests for organization: ${organizationId}`)
    } catch (error) {
      console.error('❌ Error bulk saving pull requests:', error)
      throw error
    }
  }

  // ===== ACCESS CONTROL & HELPERS =====

  /**
   * @deprecated Use getUserOrganizationMember instead
   * Helper method to get organization by user
   */
  static async getOrganizationByUser(userId: string): Promise<string | null> {
    console.warn('⚠️  getOrganizationByUser is deprecated, use getUserOrganizationMember instead')

    const member = await prisma.organizationMember.findFirst({
      where: {
        userId,
        status: 'active',
      },
      orderBy: {
        createdAt: 'desc',
      },
    })

    return member?.organizationId || null
  }

  /**
   * Verify user access to organization
   * @param userId User ID
   * @param organizationId Organization ID
   * @returns Promise<OrganizationMember | null> Organization member or null
   */
  static async getUserOrganizationMember(userId: string, organizationId: string): Promise<OrganizationMember | null> {
    console.log(`🔐 Verifying user ${userId} access to organization: ${organizationId}`)

    try {
      const member = await prisma.organizationMember.findFirst({
        where: {
          userId,
          organizationId,
          status: 'active',
        },
        include: {
          organization: {
            select: { name: true },
          },
          user: {
            select: { name: true, email: true },
          },
        },
      })

      if (member) {
        console.log(`✅ User ${userId} has ${member.role} access to organization: ${organizationId}`)
      } else {
        console.log(`❌ User ${userId} does not have access to organization: ${organizationId}`)
      }

      return member
    } catch (error) {
      console.error('❌ Error verifying user organization access:', error)
      throw error
    }
  }

  /**
   * Get all organizations for a user
   * @param userId User ID
   * @returns Promise<Organization[]> Array of organizations
   */
  static async getUserOrganizations(userId: string) {
    console.log(`🔍 Getting organizations for user: ${userId}`)

    try {
      const members = await prisma.organizationMember.findMany({
        where: {
          userId,
          status: 'active',
        },
        include: {
          organization: {
            select: { id: true, name: true, slug: true },
          },
        },
        orderBy: {
          createdAt: 'asc',
        },
      })

      const organizations = members.map((member) => member.organization)
      console.log(`✅ Found ${organizations.length} organizations for user: ${userId}`)

      return organizations
    } catch (error) {
      console.error('❌ Error getting user organizations:', error)
      throw error
    }
  }

  /**
   * Get integration statistics for an organization
   * @param organizationId Organization ID
   * @returns Promise<object> Integration statistics
   */
  static async getIntegrationStats(organizationId: string) {
    console.log(`📊 Getting integration stats for organization: ${organizationId}`)

    try {
      const [integration, repositoryCount, pullRequestCount] = await Promise.all([
        this.getIntegration(organizationId),
        prisma.repository.count({
          where: { organizationId },
        }),
        prisma.pullRequest.count({
          where: {
            repository: {
              organizationId,
            },
          },
        }),
      ])

      const stats = {
        hasIntegration: !!integration,
        installationId: integration?.installationId || null,
        isConnected: integration?.isConnected || false,
        repositoryCount,
        pullRequestCount,
        lastSyncedAt: integration?.updatedAt || null,
        metadata: integration?.metadata || null,
      }

      console.log(`✅ Integration stats for organization ${organizationId}:`, stats)
      return stats
    } catch (error) {
      console.error('❌ Error getting integration stats:', error)
      throw error
    }
  }

  /**
   * Update repository settings for organization-scoped access
   * @param repositoryId Repository ID to update
   * @param organizationId Organization ID for access control
   * @param settings Partial repository settings to update
   * @returns Promise<Repository> Updated repository
   */
  static async updateRepositorySettings(
    repositoryId: string,
    organizationId: string,
    settings: Partial<any>,
  ): Promise<any> {
    console.log(`⚙️  Updating repository settings for organization: ${organizationId}`)

    try {
      // Update repository with organization scope verification
      const updatedRepository = await prisma.repository.update({
        where: {
          id: repositoryId,
          organizationId, // Ensure the repository belongs to this organization
        },
        data: {
          ...settings,
          updatedAt: new Date(),
        },
      })

      console.log(`✅ Repository settings updated: ${repositoryId}`)
      return updatedRepository
    } catch (error) {
      console.error('❌ Error updating repository settings:', error)
      throw error
    }
  }

  /**
   * Clean up stale data for an organization
   * @param organizationId Organization ID
   * @param olderThanDays Remove data older than X days
   * @returns Promise<{removedPRs: number}> Cleanup stats
   */
  static async cleanupStaleData(organizationId: string, olderThanDays: number = 30) {
    console.log(`🧹 Cleaning up stale data for organization ${organizationId} (older than ${olderThanDays} days)`)

    try {
      const cutoffDate = new Date()
      cutoffDate.setDate(cutoffDate.getDate() - olderThanDays)

      // Remove old closed pull requests
      const { count: removedPRs } = await prisma.pullRequest.deleteMany({
        where: {
          repository: {
            organizationId,
          },
          state: 'closed',
          githubUpdatedAt: {
            lt: cutoffDate,
          },
        },
      })

      console.log(`✅ Cleanup completed for organization ${organizationId}: removed ${removedPRs} old PRs`)
      return { removedPRs }
    } catch (error) {
      console.error('❌ Error during cleanup:', error)
      throw error
    }
  }
}
