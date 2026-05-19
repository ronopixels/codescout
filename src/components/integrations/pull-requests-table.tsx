'use client'

import { cn } from '@/lib/utils'
import { useState, useEffect } from 'react'
import { Badge } from '@/components/ui/badge'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { useOrganizationContext } from '@/contexts/organization-context'
import { Pagination, usePagination } from '@/components/common/pagination'
import { ExternalLink, GitPullRequest, Loader2 } from 'lucide-react'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

interface PullRequest {
  id: string
  number: number
  title: string
  state: 'open' | 'closed' | 'merged'
  author: string
  author_avatar: string
  created_at: string
  updated_at: string
  url: string
  repository: string
  repositoryUrl: string
  headRef?: string
  baseRef?: string
  description?: string
}

interface PaginationMeta {
  currentPage: number
  totalPages: number
  totalItems: number
  itemsPerPage: number
  hasNextPage: boolean
  hasPreviousPage: boolean
}

interface PullRequestsTableProps {
  className?: string
}

export function PullRequestsTable({ className = '' }: PullRequestsTableProps) {
  const { currentOrganization } = useOrganizationContext()
  const [pullRequests, setPullRequests] = useState<PullRequest[]>([])
  const [pagination, setPagination] = useState<PaginationMeta>({
    currentPage: 1,
    totalPages: 1,
    totalItems: 0,
    itemsPerPage: 10,
    hasNextPage: false,
    hasPreviousPage: false,
  })
  const [isLoading, setIsLoading] = useState(true)
  const [stateFilter, setStateFilter] = useState<string>('all')
  const [authorFilter, setAuthorFilter] = useState<string>('all')
  const [allAuthors, setAllAuthors] = useState<string[]>(['all'])

  // Local pagination state for items per page
  const { currentPage, itemsPerPage, handlePageChange, handleItemsPerPageChange, resetPagination } = usePagination(10)

  const fetchAllAuthors = async () => {
    if (!currentOrganization?.id) return

    try {
      // Fetch a large number of PRs to get all unique authors
      const response = await fetch(
        `/api/github/pull-requests?organizationId=${currentOrganization.id}&page=1&limit=1000&state=all`,
      )

      if (response.ok) {
        const data = await response.json()
        const authors = new Set(['all'])

        data.pullRequests?.forEach((pr: any) => {
          if (pr.author && pr.author !== 'Unknown') {
            authors.add(pr.author)
          }
        })

        setAllAuthors(Array.from(authors))
        console.log(`✅ Found ${authors.size - 1} unique authors:`, Array.from(authors).slice(1))
      }
    } catch (error) {
      console.error('❌ Error fetching authors:', error)
    }
  }

  const fetchPullRequests = async (
    page: number = 1,
    limit: number = 10,
    state: string = 'all',
    author: string = 'all',
  ) => {
    if (!currentOrganization?.id) return

    setIsLoading(true)
    try {
      console.log(`🔍 Fetching pull requests: page=${page}, limit=${limit}, state=${state}, author=${author}`)

      const authorParam = author && author !== 'all' ? `&author=${encodeURIComponent(author)}` : ''
      const response = await fetch(
        `/api/github/pull-requests?organizationId=${currentOrganization.id}&page=${page}&limit=${limit}&state=${state}${authorParam}`,
      )

      if (response.ok) {
        const data = await response.json()
        console.log(`✅ Fetched ${data.pullRequests?.length || 0} pull requests`)

        setPullRequests(data.pullRequests || [])
        setPagination(data.pagination || pagination)
      } else {
        console.error('❌ Failed to fetch pull requests:', response.status)
        setPullRequests([])
      }
    } catch (error) {
      console.error('❌ Error fetching pull requests:', error)
      setPullRequests([])
    } finally {
      setIsLoading(false)
    }
  }

  // Fetch data when component mounts or dependencies change
  useEffect(() => {
    if (currentOrganization?.id) {
      fetchPullRequests(currentPage, itemsPerPage, stateFilter, authorFilter)
    }
  }, [currentOrganization?.id, currentPage, itemsPerPage, stateFilter, authorFilter])

  // Fetch all authors when organization changes
  useEffect(() => {
    if (currentOrganization?.id) {
      fetchAllAuthors()
    }
  }, [currentOrganization?.id])

  // Since we're doing server-side filtering, we use pullRequests directly
  const filteredPullRequests = pullRequests

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })
  }

  const formatTimeAgo = (dateString: string) => {
    const now = new Date()
    const date = new Date(dateString)
    const diffTime = Math.abs(now.getTime() - date.getTime())
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))

    if (diffDays === 1) return '1 day ago'
    if (diffDays < 7) return `${diffDays} days ago`
    if (diffDays < 30) return `${Math.ceil(diffDays / 7)} weeks ago`
    return formatDate(dateString)
  }

  const getStateBadge = (state: string) => {
    switch (state) {
      case 'open':
        return <Badge className="bg-success text-text-primary px-4 py-0.5">Open</Badge>
      case 'closed':
        return <Badge className="bg-error text-text-primary px-4 py-0.5">Closed</Badge>
      case 'merged':
        return <Badge className="text-text-primary bg-purple-600 px-4 py-0.5">Merged</Badge>
      default:
        return <Badge className="text-text-primary bg-gray-600 px-4 py-0.5">{state}</Badge>
    }
  }

  const handleStateFilterChange = (value: string) => {
    setStateFilter(value)
    resetPagination() // Reset to page 1 when filter changes
  }

  const handleAuthorFilterChange = (value: string) => {
    setAuthorFilter(value)
    resetPagination() // Reset to page 1 when filter changes
  }

  const handleRefresh = () => {
    fetchPullRequests(currentPage, itemsPerPage, stateFilter, authorFilter)
    fetchAllAuthors() // Also refresh the authors list
  }

  return (
    <section className={cn('space-y-6', className)}>
      {/* Header with filters */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <h2 className="text-2xl font-bold text-white">Recent Pull Requests</h2>
          <span className="text-text-secondary text-sm">{pagination.totalItems} total pull requests</span>
        </div>

        <div className="flex items-center gap-3">
          {/* State Filter */}
          <Select value={stateFilter} onValueChange={handleStateFilterChange}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All States</SelectItem>
              <SelectItem value="open">Open</SelectItem>
              <SelectItem value="closed">Closed</SelectItem>
              <SelectItem value="merged">Merged</SelectItem>
            </SelectContent>
          </Select>

          {/* Author Filter */}
          <Select value={authorFilter} onValueChange={handleAuthorFilterChange}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Authors</SelectItem>
              {allAuthors.slice(1).map((author) => (
                <SelectItem key={author} value={author}>
                  {author}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Refresh Button */}
          <Button
            onClick={handleRefresh}
            variant="outline"
            size="sm"
            disabled={isLoading}
            className="bg-surface-tertiary hover:bg-surface-active border-none">
            <GitPullRequest className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden">
        <Table className="border-border-primary [border-collapse:separate] [border-spacing:0] rounded-lg border">
          <TableHeader>
            <TableRow>
              <TableHead className="border-border-primary text-text-secondary rounded-tl-md border-b px-4 py-5 text-sm font-semibold">
                Pull request
              </TableHead>
              <TableHead className="border-border-primary text-text-secondary border-b px-4 py-5 text-sm font-semibold">
                Repository
              </TableHead>
              <TableHead className="border-border-primary text-text-secondary border-b px-4 py-5 text-sm font-semibold">
                Author
              </TableHead>
              <TableHead className="border-border-primary text-text-secondary border-b px-4 py-5 text-center text-sm font-semibold">
                State
              </TableHead>
              <TableHead className="border-border-primary text-text-secondary border-b px-4 py-5 text-sm font-semibold">
                Created
              </TableHead>
              <TableHead className="border-border-primary text-text-secondary rounded-tr-md border-b px-4 py-5 text-center text-sm font-semibold">
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={6} className="text-text-secondary border-none px-4 py-12 text-center">
                  <div className="flex items-center justify-center gap-2">
                    <Loader2 className="text-text-secondary h-5 w-5 animate-spin" />
                    <span className="text-text-secondary">Loading pull requests...</span>
                  </div>
                </TableCell>
              </TableRow>
            ) : filteredPullRequests.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-text-secondary border-none px-4 py-12 text-center">
                  <div className="flex flex-col items-center gap-2">
                    <GitPullRequest className="text-text-secondary h-8 w-8" />
                    <span className="text-text-secondary">No pull requests found</span>
                    <span className="text-text-secondary text-sm">
                      Try adjusting your filters or sync pull requests first
                    </span>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              filteredPullRequests.map((pr, idx) => {
                const isLast = idx === filteredPullRequests.length - 1
                return (
                  <TableRow key={pr.id}>
                    {/* Pull Request */}
                    <TableCell
                      className={cn(
                        'px-4 py-5 text-sm font-normal text-white',
                        isLast ? 'border-none' : 'border-border-primary border-b',
                      )}>
                      <div className="space-y-1">
                        <div
                          className="hover:text-text-muted flex max-w-md cursor-pointer items-center gap-2 truncate"
                          role="button"
                          tabIndex={0}
                          onClick={() => window.open(pr.url, '_blank')}>
                          <span>
                            #{pr.number}: {pr.title}
                          </span>
                          <ExternalLink className="h-4 w-4 flex-shrink-0" />
                        </div>
                        {pr.description && (
                          <div className="text-text-secondary max-w-md truncate text-xs">{pr.description}</div>
                        )}
                      </div>
                    </TableCell>

                    {/* Repository */}
                    <TableCell
                      className={cn(
                        'px-4 py-5 text-sm font-normal text-white',
                        isLast ? 'border-none' : 'border-border-primary border-b',
                      )}>
                      <div className="space-y-1">
                        <div className="font-medium">{pr.repository}</div>
                        {pr.headRef && pr.baseRef && (
                          <div className="text-text-secondary text-xs">
                            {pr.headRef} → {pr.baseRef}
                          </div>
                        )}
                      </div>
                    </TableCell>

                    {/* Author */}
                    <TableCell
                      className={cn(
                        'px-4 py-5 text-sm font-normal text-white',
                        isLast ? 'border-none' : 'border-border-primary border-b',
                      )}>
                      <div className="flex items-center gap-2">
                        <Avatar className="h-6 w-6">
                          {pr.author_avatar ? (
                            <img src={pr.author_avatar} alt={pr.author} className="h-6 w-6 rounded-full" />
                          ) : (
                            <div className="flex h-6 w-6 items-center justify-center rounded-full bg-gray-600">
                              <span className="text-xs text-white">{pr.author?.charAt(0)?.toUpperCase() || '?'}</span>
                            </div>
                          )}
                        </Avatar>
                        <span>{pr.author}</span>
                      </div>
                    </TableCell>

                    {/* State */}
                    <TableCell
                      className={cn(
                        'px-4 py-5 text-center text-sm font-normal text-white',
                        isLast ? 'border-none' : 'border-border-primary border-b',
                      )}>
                      {getStateBadge(pr.state)}
                    </TableCell>

                    {/* Created */}
                    <TableCell
                      className={cn(
                        'px-4 py-5 text-sm font-normal text-white',
                        isLast ? 'border-none' : 'border-border-primary border-b',
                      )}>
                      <div className="space-y-1">
                        <div>{formatTimeAgo(pr.created_at)}</div>
                        <div className="text-text-secondary text-xs">{formatDate(pr.created_at)}</div>
                      </div>
                    </TableCell>

                    {/* Actions */}
                    <TableCell
                      className={cn(
                        'px-4 py-5 text-center text-sm font-normal text-white',
                        isLast ? 'border-none' : 'border-border-primary border-b',
                      )}>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => window.open(pr.url, '_blank')}
                        className="hover:bg-surface-hover text-text-secondary hover:text-white">
                        <ExternalLink className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      {!isLoading && filteredPullRequests.length > 0 && (
        <Pagination
          totalItems={pagination.totalItems}
          currentPage={currentPage}
          itemsPerPage={itemsPerPage}
          onPageChange={handlePageChange}
          onItemsPerPageChange={handleItemsPerPageChange}
          itemsPerPageOptions={[5, 10, 25, 50]}
          maxVisiblePages={7}
          showItemsPerPage={true}
          showItemsInfo={true}
          className="w-full"
          variant="default"
          itemsPerPageLabel="per page"
          itemsInfoLabel="pull requests"
        />
      )}
    </section>
  )
}
