'use client'

import { toast } from 'sonner'
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { useOrganizationContext } from '@/contexts/organization-context'
import { useGitHubContext } from '@/contexts/github-context'
import { X, RefreshCw, ExternalLink, Check, ChevronRight, ArrowLeft } from 'lucide-react'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Pagination, usePagination } from '@/components/common/pagination'

interface Repository {
  id: string
  name: string
  fullName?: string
  description?: string
  visibility?: string
  prScanningEnabled: boolean
  url?: string
  owner?: string
}

interface PullRequest {
  id: string
  number: number
  title: string
  author: string
  createdAt: string
  state: string
  draft: boolean
  url: string
}

interface GitHubSettingsDialogProps {
  trigger?: React.ReactNode
  onSave?: (repositories: Repository[]) => void
}

export function GitHubSettingsDialog({ trigger, onSave }: GitHubSettingsDialogProps) {
  const { currentOrganization } = useOrganizationContext()
  const { repositories, isLoading, isConnected, syncRepositories, updateRepositorySettings, installations } =
    useGitHubContext()

  const [pullRequests, setPullRequests] = useState<PullRequest[]>([])
  const [isOpen, setIsOpen] = useState(false)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [selectedRepo, setSelectedRepo] = useState<Repository | null>(null)
  const [totalPrs, setTotalPrs] = useState(0)

  // Use pagination hook
  const { currentPage, itemsPerPage, handlePageChange, handleItemsPerPageChange, resetPagination } = usePagination(10)

  // Refetch pull requests when pagination changes
  useEffect(() => {
    if (selectedRepo) {
      fetchPullRequests(selectedRepo)
    }
  }, [currentPage, itemsPerPage])

  const handleRefresh = async () => {
    if (!currentOrganization?.id) return

    setIsRefreshing(true)
    try {
      await syncRepositories()
    } catch (error) {
      console.error('Error refreshing repositories:', error)
      toast.error('Failed to refresh repositories')
    } finally {
      setIsRefreshing(false)
    }
  }

  const fetchPullRequests = async (repo: Repository) => {
    if (!currentOrganization?.id) return
    try {
      // Use fullName if available, otherwise fallback to name
      const repoFullName = repo.fullName || repo.name
      console.log(`🔍 Fetching pull requests for repository: ${repoFullName}`)

      // Use the centralized pull requests API that accesses synced data
      const response = await fetch(
        `/api/github/pull-requests?organizationId=${currentOrganization.id}&page=${currentPage}&limit=${itemsPerPage}&state=all&repository=${encodeURIComponent(repoFullName)}`,
      )

      if (response.ok) {
        const data = await response.json()
        console.log(`✅ Found ${data.pullRequests?.length || 0} pull requests for ${repoFullName}`)
        console.log(`📊 Pagination info:`, data.pagination)

        // Transform the data to match the expected format
        const transformedPRs = (data.pullRequests || []).map((pr: any) => ({
          id: pr.id,
          number: pr.number,
          title: pr.title,
          author: pr.author,
          createdAt: pr.created_at,
          state: pr.state,
          draft: pr.draft || false,
          url: pr.url,
        }))

        setPullRequests(transformedPRs)
        // Use the pagination totalItems from the API which should be repository-specific
        const totalCount = data.pagination?.totalItems || transformedPRs.length
        setTotalPrs(totalCount)
        console.log(`📊 Setting total PRs to: ${totalCount}`)
        console.log(`📊 This will create ${Math.ceil(totalCount / itemsPerPage)} pages`)
      } else {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error' }))
        console.error(`❌ Failed to fetch pull requests for ${repoFullName}:`, response.status, errorData)

        if (response.status === 404) {
          toast.error(`No pull requests found for repository "${repoFullName}"`)
        } else if (response.status === 403) {
          toast.error(`No access to repository "${repoFullName}"`)
        } else {
          toast.error(`Failed to fetch pull requests (${response.status})`)
        }

        // Set empty state for this repository
        setPullRequests([])
        setTotalPrs(0)
      }
    } catch (error) {
      console.error('❌ Error fetching pull requests:', error)
      toast.error('Failed to fetch pull requests')
      setPullRequests([])
      setTotalPrs(0)
    } finally {
      // isLoading is managed by GitHub context
    }
  }

  const handleToggleChange = async (repositoryId: string, enabled: boolean) => {
    try {
      await updateRepositorySettings(repositoryId, { prScanningEnabled: enabled })
    } catch (error) {
      console.error('Error updating repository settings:', error)
      toast.error('Failed to update repository settings')
    }
  }

  const handleRepoClick = (repo: Repository) => {
    setSelectedRepo(repo)
    resetPagination()
    fetchPullRequests(repo)
  }

  const handleBackToRepos = () => {
    setSelectedRepo(null)
    setPullRequests([])
    resetPagination()
  }

  const handleConfigurePermissions = () => {
    const githubAppUrl = `https://github.com/apps/${process.env.NEXT_PUBLIC_GITHUB_APP_NAME || 'codescout'}/installations/new`
    window.open(githubAppUrl, '_blank')
  }

  const handleSave = () => {
    onSave?.(repositories)
    setIsOpen(false)
  }

  const handleCancel = () => {
    setIsOpen(false)
    setSelectedRepo(null)
    setPullRequests([])
    resetPagination()
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent showCloseButton={false} className="bg-surface-secondary border-none p-6 text-white sm:max-w-7xl">
        <DialogHeader className="space-y-4">
          <div className="flex items-center justify-between">
            <DialogTitle className="text-lg font-semibold text-white">
              {selectedRepo ? (
                <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleBackToRepos}
                    className="p-0 text-white hover:bg-transparent">
                    <ArrowLeft className="h-4 w-4" />
                  </Button>
                  {selectedRepo.name}
                </div>
              ) : (
                'GitHub settings'
              )}
            </DialogTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleCancel}
              className="hover:bg-surface-hover h-8 w-8 p-0 text-white">
              <X className="h-4 w-4" />
            </Button>
          </div>
          {!selectedRepo && (
            <p className="text-text-secondary text-sm">
              Select which GitHub repositories you want CodeScout to evaluate.
            </p>
          )}
        </DialogHeader>

        <div className="space-y-4">
          {/* Repository View */}
          {!selectedRepo && (
            <>
              {/* Action Buttons */}
              <div className="flex items-center justify-between">
                <Button
                  onClick={handleRefresh}
                  variant="outline"
                  disabled={isRefreshing || isLoading}
                  size="sm"
                  className="border-border-secondary hover:bg-surface-hover bg-transparent text-white">
                  <RefreshCw className={`mr-2 h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                  {isRefreshing ? 'Refreshing...' : 'Refresh'}
                </Button>
                <Button
                  onClick={handleConfigurePermissions}
                  variant="ghost"
                  size="sm"
                  className="text-text-secondary hover:bg-transparent hover:text-white">
                  Configure repo permissions in GitHub
                  <ExternalLink className="ml-2 h-4 w-4" />
                </Button>
              </div>

              {/* Repository Table */}
              <div className="w-full">
                <Table className="border-border-primary [border-collapse:separate] [border-spacing:0] rounded-md border">
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="border-border-primary text-text-secondary w-[40%] border-b px-4 py-3 text-sm font-semibold">
                        Repository
                      </TableHead>
                      <TableHead className="border-border-primary text-text-secondary w-[35%] border-b px-4 py-3 text-sm font-semibold">
                        Description
                      </TableHead>
                      <TableHead className="border-border-primary text-text-secondary w-[15%] border-b px-4 py-3 text-sm font-semibold">
                        Visibility
                      </TableHead>
                      <TableHead className="border-border-primary text-text-secondary w-[10%] border-b px-4 py-3 text-center text-sm font-semibold">
                        Enable PR scanning
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {isLoading ? (
                      <TableRow>
                        <TableCell
                          colSpan={4}
                          className="border-border-primary text-text-secondary border-b px-4 py-8 text-center text-sm">
                          Loading repositories...
                        </TableCell>
                      </TableRow>
                    ) : repositories.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={4}
                          className="border-border-primary text-text-secondary border-b px-4 py-8 text-center text-sm">
                          <div className="space-y-3">
                            <p>No repositories found for this organization.</p>
                            <p className="text-xs">To connect repositories from another GitHub account:</p>
                            <ol className="mx-auto max-w-md space-y-1 text-center text-xs">
                              <li>1. Install the GitHub App on the target account (e.g., BuildPulse)</li>
                              <li>2. Select the repositories you want to access</li>
                              <li>3. Come back here and click "Refresh"</li>
                            </ol>
                            <button
                              onClick={() => {
                                const githubAppName = process.env.NEXT_PUBLIC_GITHUB_APP_NAME || 'codescout'
                                window.open(`https://github.com/apps/${githubAppName}/installations/new`, '_blank')
                              }}
                              className="mt-2 text-sm text-blue-400 underline hover:text-blue-300">
                              Install GitHub App on Another Account
                            </button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ) : (
                      <>
                        {repositories.map((repository, index) => (
                          <TableRow
                            key={repository.id}
                            className="hover:bg-surface-hover cursor-pointer"
                            onClick={() => handleRepoClick(repository)}>
                            <TableCell
                              className={`px-4 py-4 text-sm font-normal text-white ${index === repositories.length - 1 ? '' : 'border-border-primary border-b'}`}>
                              <div className="flex items-center justify-between">
                                <span className="font-medium">{repository.name}</span>
                                <ChevronRight className="text-text-secondary h-4 w-4" />
                              </div>
                            </TableCell>
                            <TableCell
                              className={`text-text-secondary px-4 py-4 text-sm font-normal ${index === repositories.length - 1 ? '' : 'border-border-primary border-b'}`}>
                              {repository.description || 'No description'}
                            </TableCell>
                            <TableCell
                              className={`px-4 py-4 text-sm font-normal text-white ${index === repositories.length - 1 ? '' : 'border-border-primary border-b'}`}>
                              <span className="capitalize">{repository.visibility}</span>
                            </TableCell>
                            <TableCell
                              className={`px-4 py-4 text-center text-sm font-normal ${index === repositories.length - 1 ? '' : 'border-border-primary border-b'}`}>
                              <div className="relative inline-block" onClick={(e) => e.stopPropagation()}>
                                <Switch
                                  checked={repository.prScanningEnabled}
                                  onCheckedChange={(checked) => handleToggleChange(repository.id, checked)}
                                />
                                {repository.prScanningEnabled && (
                                  <div className="pointer-events-none absolute top-[48%] right-[4px] -translate-y-1/2 transform">
                                    <Check className="text-text-tertiary h-3.5 w-3.5" />
                                  </div>
                                )}
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </>
                    )}
                  </TableBody>
                </Table>
              </div>
            </>
          )}

          {/* Pull Requests View */}
          {selectedRepo && (
            <>
              <p className="text-text-secondary text-sm">Recent pull requests for {selectedRepo.name}</p>

              <div className="w-full">
                <div className="border-border-primary max-h-[60vh] overflow-auto rounded-md border">
                  <Table className="border-border-primary [border-collapse:separate] [border-spacing:0] border-none">
                    <TableHeader>
                      <TableRow>
                        <TableHead className="border-border-primary text-text-secondary border-b px-4 py-5 text-sm font-semibold">
                          #
                        </TableHead>
                        <TableHead className="border-border-primary text-text-secondary border-b px-4 py-5 text-sm font-semibold">
                          Title
                        </TableHead>
                        <TableHead className="border-border-primary text-text-secondary border-b px-4 py-5 text-sm font-semibold">
                          Author
                        </TableHead>
                        <TableHead className="border-border-primary text-text-secondary border-b px-4 py-5 text-sm font-semibold">
                          Created
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {isLoading ? (
                        <TableRow>
                          <TableCell colSpan={4} className="text-text-secondary border-none px-4 py-12 text-center">
                            Loading pull requests...
                          </TableCell>
                        </TableRow>
                      ) : pullRequests.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={4} className="text-text-secondary border-none px-4 py-12 text-center">
                            No pull requests found.
                          </TableCell>
                        </TableRow>
                      ) : (
                        <>
                          {pullRequests.map((pr, index) => (
                            <TableRow key={pr.id} className="hover:bg-surface-hover">
                              <TableCell
                                className={`px-4 py-5 text-sm font-normal text-white ${index === pullRequests.length - 1 ? 'border-none' : 'border-border-primary border-b'}`}>
                                {pr.number}
                              </TableCell>
                              <TableCell
                                className={`px-4 py-5 text-sm font-normal text-white ${index === pullRequests.length - 1 ? 'border-none' : 'border-border-primary border-b'}`}>
                                <a
                                  href={pr.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="hover:text-text-muted"
                                  onClick={(e) => e.stopPropagation()}>
                                  {pr.title}
                                </a>
                                {pr.draft && <span className="text-text-secondary ml-2 text-xs">[Draft]</span>}
                              </TableCell>
                              <TableCell
                                className={`px-4 py-5 text-sm font-normal text-white ${index === pullRequests.length - 1 ? 'border-none' : 'border-border-primary border-b'}`}>
                                {pr.author}
                              </TableCell>
                              <TableCell
                                className={`px-4 py-5 text-sm font-normal text-white ${index === pullRequests.length - 1 ? 'border-none' : 'border-border-primary border-b'}`}>
                                {new Date(pr.createdAt).toLocaleDateString()}
                              </TableCell>
                            </TableRow>
                          ))}
                        </>
                      )}
                    </TableBody>
                  </Table>
                </div>

                {/* Pagination */}
                {!isLoading && pullRequests.length > 0 && totalPrs > itemsPerPage && (
                  <Pagination
                    totalItems={totalPrs}
                    currentPage={currentPage}
                    itemsPerPage={itemsPerPage}
                    onPageChange={handlePageChange}
                    onItemsPerPageChange={handleItemsPerPageChange}
                    itemsPerPageOptions={[5, 10, 25, 50]}
                    maxVisiblePages={7}
                    showItemsPerPage={true}
                    showItemsInfo={true}
                    className="mt-4 w-full"
                    variant="default"
                    itemsPerPageLabel="per page"
                    itemsInfoLabel="pull requests"
                  />
                )}
              </div>
            </>
          )}

          {/* Bottom Action Buttons - Only show on repository view */}
          {!selectedRepo && (
            <div className="flex items-center justify-end space-x-3 pt-4">
              <Button onClick={handleCancel} variant="ghost" className="hover:bg-surface-hover text-white">
                Cancel
              </Button>
              <Button onClick={handleSave} className="text-text-dark bg-white hover:bg-gray-200">
                Save
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
