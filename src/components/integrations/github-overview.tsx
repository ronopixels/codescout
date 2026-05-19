'use client'

import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Database, GitPullRequest } from 'lucide-react'
import { useOrganizationContext } from '@/contexts/organization-context'
import { PullRequestsTable } from '@/components/integrations/pull-requests-table'

interface GitHubStats {
  totalRepositories: number
  prScanningEnabled: number
  recentPullRequests: number
  lastUpdated: string | null
}

interface GitHubOverviewProps {
  className?: string
}

export function GitHubOverview({ className = '' }: GitHubOverviewProps) {
  const { currentOrganization } = useOrganizationContext()
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [stats, setStats] = useState<GitHubStats>({
    totalRepositories: 0,
    prScanningEnabled: 0,
    recentPullRequests: 0,
    lastUpdated: null,
  })

  useEffect(() => {
    if (currentOrganization?.id) {
      fetchStats()
    }
  }, [currentOrganization?.id])

  const fetchStats = async () => {
    if (!currentOrganization?.id) return

    try {
      // Fetch repositories using the new endpoint
      const repoResponse = await fetch(`/api/github/repositories?organizationId=${currentOrganization.id}`)
      if (repoResponse.ok) {
        const repoData = await repoResponse.json()

        // Fetch pull requests using the new endpoint
        const prResponse = await fetch(`/api/github/sync/pull-requests?organizationId=${currentOrganization.id}`)
        const prData = await prResponse.json()

        console.log('Fetched repo data:', repoData)
        console.log('Fetched PR data:', prData)

        setStats({
          totalRepositories: repoData.repositories?.length || 0,
          prScanningEnabled: repoData.repositories?.filter((r: any) => r.prScanningEnabled).length || 0,
          recentPullRequests: prData.pullRequests?.length || 0,
          lastUpdated: repoData.lastSyncedAt || prData.lastSyncedAt || null,
        })
      } else if (repoResponse.status === 404) {
        // GitHub integration not found for this organization
        const errorData = await repoResponse.json()
        console.warn('GitHub integration not found:', errorData.error)

        // Set empty stats for this organization
        setStats({
          totalRepositories: 0,
          prScanningEnabled: 0,
          recentPullRequests: 0,
          lastUpdated: null,
        })

        // Don't show error toast immediately, let user configure via settings
        console.log(`ℹ️ No GitHub integration found for ${currentOrganization.name}`)
      } else {
        console.error('Failed to fetch repositories:', repoResponse.status)
        // Set empty stats on other errors too
        setStats({
          totalRepositories: 0,
          prScanningEnabled: 0,
          recentPullRequests: 0,
          lastUpdated: null,
        })
      }
    } catch (error) {
      console.error('Error fetching stats:', error)
      toast.error('Failed to fetch GitHub integration data')
    }
  }

  const handleSyncRepositories = async () => {
    if (!currentOrganization?.id) return

    setIsRefreshing(true)
    try {
      const response = await fetch(`/api/github/repositories?organizationId=${currentOrganization.id}&sync=true`)

      if (response.ok) {
        const data = await response.json()
        toast.success(`Synced ${data.repositories?.length || 0} repositories from GitHub`)
        await fetchStats()
      } else {
        toast.error('Failed to sync repositories')
      }
    } catch (error) {
      console.error('Error syncing repositories:', error)
      toast.error('Failed to sync repositories')
    } finally {
      setIsRefreshing(false)
    }
  }

  const handleSyncPullRequests = async () => {
    if (!currentOrganization?.id) return

    setIsRefreshing(true)
    try {
      // First get repositories
      const repoResponse = await fetch(`/api/github/repositories?organizationId=${currentOrganization.id}`)
      if (!repoResponse.ok) {
        toast.error('Please sync repositories first')
        return
      }

      const repoData = await repoResponse.json()
      const enabledRepos =
        repoData.repositories?.filter((r: any) => r.prScanningEnabled).map((r: any) => r.fullName || r.name) || []

      if (enabledRepos.length === 0) {
        toast.warning('No repositories have PR scanning enabled')
        return
      }

      const response = await fetch('/api/github/sync/pull-requests', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          repositories: enabledRepos,
          organizationId: currentOrganization.id,
        }),
      })

      if (response.ok) {
        const data = await response.json()
        toast.success(`Synced ${data.count} pull requests`)
        await fetchStats()
      } else {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error' }))
        console.error('Sync error:', errorData)
        toast.error('Failed to sync pull requests')
      }
    } catch (error) {
      console.error('Error syncing pull requests:', error)
      toast.error('Failed to sync pull requests')
    } finally {
      setIsRefreshing(false)
    }
  }

  return (
    <div className={cn('space-y-6', className)}>
      {/* Header with sync buttons */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white">GitHub Integration</h2>
          <p className="text-text-secondary mt-2">
            {stats.totalRepositories} repositories connected • {stats.prScanningEnabled} monitored
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            onClick={handleSyncRepositories}
            variant="outline"
            disabled={isRefreshing}
            className="bg-surface-tertiary hover:bg-surface-active border-none">
            <Database className={`h-4 w-4 ${isRefreshing ? 'animate-pulse' : ''}`} />
            {isRefreshing ? 'Syncing...' : 'Sync Repositories'}
          </Button>
          <Button
            onClick={handleSyncPullRequests}
            variant="outline"
            disabled={isRefreshing}
            className="bg-surface-tertiary hover:bg-surface-active border-none">
            <GitPullRequest className="h-4 w-4" />
            Sync Pull Requests
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <div className="bg-surface-secondary rounded-lg p-6">
          <h3 className="text-text-secondary text-sm font-medium">Total Repositories</h3>
          <p className="mt-2 text-4xl font-bold text-white">{stats.totalRepositories}</p>
          <p className="text-text-secondary mt-2 text-sm">
            {stats.totalRepositories === 0
              ? 'No repositories connected - Configure in settings'
              : `${stats.prScanningEnabled} with PR scanning enabled`}
          </p>
        </div>

        <div className="bg-surface-secondary rounded-lg p-6">
          <h3 className="text-text-secondary text-sm font-medium">Recent Pull Requests</h3>
          <p className="mt-2 text-4xl font-bold text-white">{stats.recentPullRequests}</p>
          <p className="text-text-secondary mt-2 text-sm">
            {stats.recentPullRequests === 0
              ? 'Sync pull requests to see data'
              : `${stats.recentPullRequests} currently open`}
          </p>
        </div>

        <div className="bg-surface-secondary rounded-lg p-6">
          <h3 className="text-text-secondary text-sm font-medium">Last Updated</h3>
          <p className="mt-2 text-2xl font-bold text-white">
            {stats.lastUpdated ? new Date(stats.lastUpdated).toLocaleDateString() : 'Never'}
          </p>
          <p className="text-text-secondary mt-2 text-sm">
            {stats.lastUpdated ? 'Auto-refreshes every 5 minutes' : 'Connect repositories to start syncing'}
          </p>
        </div>
      </div>

      {/* Recent Pull Requests */}
      <div className="bg-surface-secondary rounded-lg p-6">
        <PullRequestsTable />
      </div>
    </div>
  )
}
