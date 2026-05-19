'use client'

import { toast } from 'sonner'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { ArrowLeft, GitPullRequest, Database } from 'lucide-react'
import { useOrganizationContext } from '@/contexts/organization-context'
import { PullRequestsTable } from '@/components/integrations/pull-requests-table'

interface GitHubStats {
  totalRepositories: number
  prScanningEnabled: number
  recentPullRequests: number
  lastUpdated: string | null
}

export default function GitHubIntegrationPage() {
  const router = useRouter()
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
      }
    } catch (error) {
      console.error('Error fetching stats:', error)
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
    <div className="bg-text-dark min-h-screen p-6">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.push('/dashboard/integrations')}
              className="text-text-secondary hover:text-white">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Integrations
            </Button>
          </div>
          <div className="flex items-center gap-2">
            <Button
              onClick={handleSyncRepositories}
              variant="outline"
              disabled={isRefreshing}
              className="border-border-secondary hover:bg-surface-hover bg-transparent text-white">
              <Database className={`h-4 w-4 ${isRefreshing ? 'animate-pulse' : ''}`} />
              {isRefreshing ? 'Syncing...' : 'Sync Repositories'}
            </Button>
            <Button
              onClick={handleSyncPullRequests}
              variant="outline"
              disabled={isRefreshing}
              className="border-border-secondary hover:bg-surface-hover bg-transparent text-white">
              <GitPullRequest className="h-4 w-4" />
              Sync Pull Requests
            </Button>
          </div>
        </div>

        {/* Title */}
        <div>
          <h1 className="text-3xl font-bold text-white">GitHub Integration</h1>
          <p className="text-text-secondary mt-2">
            {stats.totalRepositories} repositories connected • {stats.prScanningEnabled} monitored
          </p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="bg-surface-secondary rounded-lg p-6">
            <h3 className="text-text-secondary text-sm font-medium">Total Repositories</h3>
            <p className="mt-2 text-4xl font-bold text-white">{stats.totalRepositories}</p>
            <p className="text-text-secondary mt-2 text-sm">{stats.prScanningEnabled} with PR scanning enabled</p>
          </div>

          <div className="bg-surface-secondary rounded-lg p-6">
            <h3 className="text-text-secondary text-sm font-medium">Recent Pull Requests</h3>
            <p className="mt-2 text-4xl font-bold text-white">{stats.recentPullRequests}</p>
            <p className="text-text-secondary mt-2 text-sm">{stats.recentPullRequests} currently open</p>
          </div>

          <div className="bg-surface-secondary rounded-lg p-6">
            <h3 className="text-text-secondary text-sm font-medium">Last Updated</h3>
            <p className="mt-2 text-2xl font-bold text-white">
              {stats.lastUpdated ? new Date(stats.lastUpdated).toLocaleDateString() : 'Never'}
            </p>
            <p className="text-text-secondary mt-2 text-sm">Auto-refreshes every 5 minutes</p>
          </div>
        </div>

        {/* Recent Pull Requests */}
        <div className="bg-surface-secondary rounded-lg p-6">
          <PullRequestsTable />
        </div>
      </div>
    </div>
  )
}
