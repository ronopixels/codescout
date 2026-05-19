'use client'

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { useOrganizationContext } from './organization-context'
import { toast } from 'sonner'

// Types
interface GitHubInstallation {
  id: string | number
  account: {
    login: string
    type: string
    avatar_url?: string
  }
  permissions?: any
  repository_selection?: string
  isConnected?: boolean
}

interface GitHubRepository {
  id: string
  externalId: string
  name: string
  fullName: string
  url: string
  defaultBranch: string
  visibility?: string
  description?: string
  prScanningEnabled: boolean
  lastSyncedAt?: string
  createdAt: string
  updatedAt: string
}

interface GitHubIntegration {
  id: string
  organizationId: string
  installationId?: string
  isConnected: boolean
  metadata?: any
  createdAt: string
  updatedAt: string
}

interface GitHubStats {
  totalRepositories: number
  totalPullRequests: number
  activeChecks: number
  lastSyncedAt?: string
}

// Context interface
interface GitHubContextType {
  // State
  integration: GitHubIntegration | null
  installations: GitHubInstallation[]
  repositories: GitHubRepository[]
  stats: GitHubStats | null
  isLoading: boolean
  isConnecting: boolean
  error: string | null

  // Actions
  checkConnection: () => Promise<void>
  connectInstallation: (installationId: string) => Promise<boolean>
  syncRepositories: () => Promise<boolean>
  syncInstallations: () => Promise<boolean>
  refreshStats: () => Promise<void>
  updateRepositorySettings: (repositoryId: string, settings: Partial<GitHubRepository>) => Promise<boolean>

  // Utilities
  isConnected: boolean
  canManageRepositories: boolean
}

// Context
const GitHubContext = createContext<GitHubContextType | undefined>(undefined)

// Provider
export function GitHubProvider({ children }: { children: React.ReactNode }) {
  const { currentOrganization } = useOrganizationContext()
  const [integration, setIntegration] = useState<GitHubIntegration | null>(null)
  const [installations, setInstallations] = useState<GitHubInstallation[]>([])
  const [repositories, setRepositories] = useState<GitHubRepository[]>([])
  const [stats, setStats] = useState<GitHubStats | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [isConnecting, setIsConnecting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Computed values
  const isConnected = integration?.isConnected === true && integration?.installationId != null
  const canManageRepositories = isConnected && repositories.length > 0

  // Check connection when organization changes
  useEffect(() => {
    if (currentOrganization?.id) {
      checkConnection()
    } else {
      // Reset state when no organization
      setIntegration(null)
      setInstallations([])
      setRepositories([])
      setStats(null)
      setError(null)
    }
  }, [currentOrganization?.id])

  // Fetch repositories
  const fetchRepositories = useCallback(async () => {
    if (!currentOrganization?.id) return

    try {
      const response = await fetch(`/api/github/repositories?organizationId=${currentOrganization.id}`)

      if (response.ok) {
        const data = await response.json()
        setRepositories(data.repositories || [])
        console.log(`📚 Loaded ${data.repositories?.length || 0} repositories`)
      } else if (response.status === 404) {
        // No integration found - this is expected for new organizations
        setRepositories([])
      } else {
        throw new Error('Failed to fetch repositories')
      }
    } catch (error) {
      console.error('❌ Error fetching repositories:', error)
      setRepositories([])
    }
  }, [currentOrganization?.id])

  // Refresh stats
  const refreshStats = useCallback(async () => {
    if (!currentOrganization?.id) return

    try {
      console.log(`📊 Refreshing GitHub stats for organization: ${currentOrganization.id}`)

      const response = await fetch(`/api/github/repositories?organizationId=${currentOrganization.id}`)

      if (response.ok) {
        const data = await response.json()
        const repos = data.repositories || []

        // Calculate basic stats from repositories
        setStats({
          totalRepositories: repos.length,
          totalPullRequests: 0, // Will be enhanced with actual PR count
          activeChecks: repos.filter((r: GitHubRepository) => r.prScanningEnabled).length,
          lastSyncedAt: data.syncedAt || repos[0]?.lastSyncedAt,
        })
      }
    } catch (error) {
      console.error('❌ Error refreshing stats:', error)
    }
  }, [currentOrganization?.id])

  // Check GitHub connection
  const checkConnection = useCallback(async () => {
    if (!currentOrganization?.id) return

    setIsLoading(true)
    setError(null)

    try {
      console.log(`🔍 Checking GitHub integration for organization: ${currentOrganization.id}`)

      // Check for existing integration
      const integrationResponse = await fetch(`/api/internal/db/integrations?organizationId=${currentOrganization.id}`)
      let foundIntegration = null

      if (integrationResponse.ok) {
        const integrationData = await integrationResponse.json()
        const githubIntegration = integrationData.integration

        if (githubIntegration && githubIntegration.vendor === 'github') {
          console.log('✅ Found existing GitHub integration')
          setIntegration(githubIntegration)
          foundIntegration = githubIntegration
        } else {
          console.log('ℹ️  No GitHub integration found')
          setIntegration(null)
        }
      }

      // Check installations
      const installationsResponse = await fetch(`/api/github/installations?organizationId=${currentOrganization.id}`)

      if (installationsResponse.ok) {
        const installationsData = await installationsResponse.json()
        setInstallations(installationsData.installations || [])
        console.log(`📱 Found ${installationsData.installations?.length || 0} GitHub installations`)
      }

      // If connected, fetch repositories and stats - use the found integration instead of isConnected
      const hasConnection = foundIntegration?.isConnected === true && foundIntegration?.installationId != null
      if (hasConnection) {
        await Promise.all([fetchRepositories(), refreshStats()])
      }
    } catch (error) {
      console.error('❌ Error checking GitHub connection:', error)
      setError('Failed to check GitHub connection')
    } finally {
      setIsLoading(false)
    }
  }, [currentOrganization?.id, fetchRepositories, refreshStats])

  // Connect installation
  const connectInstallation = useCallback(
    async (installationId: string): Promise<boolean> => {
      if (!currentOrganization?.id) return false

      setIsConnecting(true)
      setError(null)

      try {
        console.log(`🔗 Connecting installation ${installationId} to organization: ${currentOrganization.id}`)

        const response = await fetch('/api/github/sync-installation', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            organizationId: currentOrganization.id,
            installationId,
          }),
        })

        if (response.ok) {
          const data = await response.json()
          setIntegration(data.integration)
          toast.success(`Connected to ${data.integration?.metadata?.account?.login || 'GitHub'}`)

          // Refresh data after connection
          await checkConnection()
          return true
        } else {
          const errorData = await response.json()
          throw new Error(errorData.error || 'Failed to connect installation')
        }
      } catch (error: any) {
        console.error('❌ Error connecting installation:', error)
        setError(error.message)
        toast.error(error.message || 'Failed to connect to GitHub')
        return false
      } finally {
        setIsConnecting(false)
      }
    },
    [currentOrganization?.id, checkConnection],
  )

  // Sync repositories
  const syncRepositories = useCallback(async (): Promise<boolean> => {
    if (!currentOrganization?.id) return false

    setIsLoading(true)
    setError(null)

    try {
      console.log(`🔄 Syncing repositories for organization: ${currentOrganization.id}`)

      const response = await fetch(`/api/github/repositories?organizationId=${currentOrganization.id}&sync=true`)

      if (response.ok) {
        const data = await response.json()
        setRepositories(data.repositories || [])
        toast.success(`Synced ${data.repositories?.length || 0} repositories`)
        return true
      } else {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to sync repositories')
      }
    } catch (error: any) {
      console.error('❌ Error syncing repositories:', error)
      setError(error.message)
      toast.error(error.message || 'Failed to sync repositories')
      return false
    } finally {
      setIsLoading(false)
    }
  }, [currentOrganization?.id])

  // Sync installations
  const syncInstallations = useCallback(async (): Promise<boolean> => {
    if (!currentOrganization?.id) return false

    setIsLoading(true)
    setError(null)

    try {
      console.log(`🔄 Syncing installations for organization: ${currentOrganization.id}`)

      const response = await fetch('/api/github/manual-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ organizationId: currentOrganization.id }),
      })

      if (response.ok) {
        const data = await response.json()

        if (data.success) {
          toast.success(data.message || 'Installations synced successfully')
          await checkConnection() // Refresh all data
          return true
        } else {
          throw new Error(data.message || 'Failed to sync installations')
        }
      } else {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to sync installations')
      }
    } catch (error: any) {
      console.error('❌ Error syncing installations:', error)
      setError(error.message)
      toast.error(error.message || 'Failed to sync installations')
      return false
    } finally {
      setIsLoading(false)
    }
  }, [currentOrganization?.id, checkConnection])

  // Update repository settings
  const updateRepositorySettings = useCallback(
    async (repositoryId: string, settings: Partial<GitHubRepository>): Promise<boolean> => {
      if (!currentOrganization?.id) return false

      try {
        console.log(`⚙️  Updating repository settings for: ${repositoryId}`)

        const response = await fetch(`/api/github/repositories/settings`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            organizationId: currentOrganization.id,
            repositoryId,
            settings,
          }),
        })

        if (response.ok) {
          // Update local state
          setRepositories((prev) => prev.map((repo) => (repo.id === repositoryId ? { ...repo, ...settings } : repo)))

          toast.success('Repository settings updated')
          return true
        } else {
          throw new Error('Failed to update repository settings')
        }
      } catch (error: any) {
        console.error('❌ Error updating repository settings:', error)
        toast.error(error.message || 'Failed to update repository settings')
        return false
      }
    },
    [currentOrganization?.id],
  )

  // Context value
  const value: GitHubContextType = {
    // State
    integration,
    installations,
    repositories,
    stats,
    isLoading,
    isConnecting,
    error,

    // Actions
    checkConnection,
    connectInstallation,
    syncRepositories,
    syncInstallations,
    refreshStats,
    updateRepositorySettings,

    // Utilities
    isConnected,
    canManageRepositories,
  }

  return <GitHubContext.Provider value={value}>{children}</GitHubContext.Provider>
}

// Hook
export function useGitHubContext() {
  const context = useContext(GitHubContext)
  if (context === undefined) {
    throw new Error('useGitHubContext must be used within a GitHubProvider')
  }
  return context
}
