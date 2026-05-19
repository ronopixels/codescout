'use client'

import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Avatar } from '@/components/ui/avatar'
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { RefreshCw, ExternalLink, GitPullRequest, Calendar, User, FileText } from 'lucide-react'
import { useOrganizationContext } from '@/contexts/organization-context'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

interface PullRequest {
  id: number
  number: number
  title: string
  state: 'open' | 'closed' | 'merged'
  author: string
  author_avatar: string
  created_at: string
  updated_at: string
  head_ref: string
  base_ref: string
  changed_files: number
  additions: number
  deletions: number
  url: string
}

interface PullRequestsSectionProps {
  repositoryName: string
  isVisible: boolean
}

export function PullRequestsSection({ repositoryName, isVisible }: PullRequestsSectionProps) {
  const { currentOrganization } = useOrganizationContext()
  const [pulls, setPulls] = useState<PullRequest[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [lastFetched, setLastFetched] = useState<Date | null>(null)

  const fetchPullRequests = async () => {
    if (!repositoryName || !isVisible) return

    setIsLoading(true)
    try {
      const [owner, repo] = repositoryName.split('/')
      const response = await fetch(
        `/api/github/repositories/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls?organizationId=${currentOrganization?.id}&state=all&limit=50`,
      )

      if (response.ok) {
        const data = await response.json()
        setPulls(data.pulls || [])
        setLastFetched(new Date())
        console.log(`✅ Fetched ${data.pulls?.length || 0} pull requests for ${repositoryName}`)
      } else {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error' }))
        console.error(`❌ Failed to fetch pull requests for ${repositoryName}:`, response.status, errorData)
        toast.error(`Failed to fetch pull requests for ${repositoryName}`)
      }
    } catch (error) {
      console.error('Error fetching pull requests:', error)
      toast.error('Failed to fetch pull requests')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    if (isVisible && !lastFetched) {
      fetchPullRequests()
    }
  }, [isVisible, repositoryName])

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })
  }

  const getStateColors = (state: string) => {
    switch (state) {
      case 'open':
        return 'bg-green-600/20 text-green-400 border-green-600/30'
      case 'closed':
        return 'bg-red-600/20 text-red-400 border-red-600/30'
      case 'merged':
        return 'bg-purple-600/20 text-purple-400 border-purple-600/30'
      default:
        return 'bg-gray-600/20 text-gray-400 border-gray-600/30'
    }
  }

  if (!isVisible) {
    return null
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <GitPullRequest className="h-5 w-5 text-white" />
          <h3 className="text-lg font-semibold text-white">Pull Requests for {repositoryName}</h3>
          {lastFetched && (
            <span className="text-sm text-gray-400">(Last updated: {formatDate(lastFetched.toISOString())})</span>
          )}
        </div>
        <Button
          onClick={fetchPullRequests}
          variant="outline"
          size="sm"
          disabled={isLoading}
          className="border-border-secondary hover:bg-surface-hover bg-transparent text-white">
          <RefreshCw className={`mr-2 h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
          {isLoading ? 'Loading...' : 'Refresh'}
        </Button>
      </div>

      {isLoading && pulls.length === 0 ? (
        <div className="border-border-primary bg-surface-tertiary rounded-md border p-8 text-center">
          <div className="flex items-center justify-center">
            <RefreshCw className="mr-2 h-5 w-5 animate-spin text-white" />
            <span className="text-white">Loading pull requests...</span>
          </div>
        </div>
      ) : pulls.length === 0 ? (
        <div className="border-border-primary bg-surface-tertiary rounded-md border p-8 text-center">
          <GitPullRequest className="mx-auto h-12 w-12 text-gray-500" />
          <h3 className="mt-4 text-lg font-medium text-white">No pull requests found</h3>
          <p className="mt-2 text-sm text-gray-400">This repository doesn't have any pull requests yet.</p>
        </div>
      ) : (
        <div className="border-border-primary bg-surface-tertiary rounded-md border">
          <Table>
            <TableHeader>
              <TableRow className="border-border-primary border-b hover:bg-transparent">
                <TableHead className="text-text-secondary w-[60px] text-sm font-semibold">#</TableHead>
                <TableHead className="text-text-secondary text-sm font-semibold">Title</TableHead>
                <TableHead className="text-text-secondary w-[100px] text-sm font-semibold">Status</TableHead>
                <TableHead className="text-text-secondary w-[120px] text-sm font-semibold">Author</TableHead>
                <TableHead className="text-text-secondary w-[100px] text-sm font-semibold">Changes</TableHead>
                <TableHead className="text-text-secondary w-[120px] text-sm font-semibold">Created</TableHead>
                <TableHead className="text-text-secondary w-[60px] text-sm font-semibold"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pulls.map((pr, idx) => {
                const isLast = idx === pulls.length - 1
                return (
                  <TableRow key={pr.id} className="border-border-primary border-b">
                    <TableCell
                      className={cn(
                        'px-4 py-5 text-sm font-normal text-white',
                        isLast ? 'border-none' : 'border-border-primary border-b',
                      )}>
                      #{pr.number}
                    </TableCell>
                    <TableCell
                      className={cn(
                        'px-4 py-5 text-sm font-normal text-white',
                        isLast ? 'border-none' : 'border-border-primary border-b',
                      )}>
                      <div className="max-w-md">
                        <div className="truncate font-medium">{pr.title}</div>
                        <div className="mt-1 text-xs text-gray-400">
                          {pr.head_ref} → {pr.base_ref}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell
                      className={cn(
                        'px-4 py-5 text-sm font-normal text-white',
                        isLast ? 'border-none' : 'border-border-primary border-b',
                      )}>
                      <Badge className={`text-xs font-medium ${getStateColors(pr.state)}`}>
                        {pr.state.charAt(0).toUpperCase() + pr.state.slice(1)}
                      </Badge>
                    </TableCell>
                    <TableCell
                      className={cn(
                        'px-4 py-5 text-sm font-normal text-white',
                        isLast ? 'border-none' : 'border-border-primary border-b',
                      )}>
                      <div className="flex items-center gap-2">
                        <Avatar className="h-6 w-6">
                          <img src={pr.author_avatar} alt={pr.author} className="h-full w-full rounded-full" />
                        </Avatar>
                        <span className="truncate text-sm text-white">{pr.author}</span>
                      </div>
                    </TableCell>
                    <TableCell
                      className={cn(
                        'px-4 py-5 text-sm font-normal text-white',
                        isLast ? 'border-none' : 'border-border-primary border-b',
                      )}>
                      <div className="flex items-center gap-1 text-xs">
                        <FileText className="h-3 w-3 text-gray-400" />
                        <span className="text-white">{pr.changed_files}</span>
                        <span className="text-green-400">+{pr.additions}</span>
                        <span className="text-red-400">-{pr.deletions}</span>
                      </div>
                    </TableCell>
                    <TableCell
                      className={cn(
                        'px-4 py-5 text-sm font-normal text-white',
                        isLast ? 'border-none' : 'border-border-primary border-b',
                      )}>
                      <div className="flex items-center gap-1 text-xs text-gray-400">
                        <Calendar className="h-3 w-3" />
                        {formatDate(pr.created_at)}
                      </div>
                    </TableCell>
                    <TableCell
                      className={cn(
                        'px-4 py-5 text-sm font-normal text-white',
                        isLast ? 'border-none' : 'border-border-primary border-b',
                      )}>
                      <a
                        href={pr.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center p-1 text-gray-400 transition-colors hover:text-white">
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}
