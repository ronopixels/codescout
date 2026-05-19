'use client'

import { toast } from 'sonner'
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { ModalBottomSeparator } from '@/components/common/modal-bottom-separator'
import { X, RefreshCw, ExternalLink, Check, GitPullRequest, Database } from 'lucide-react'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'

interface Repository {
  id: string
  name: string
  description: string
  visibility: 'private' | 'public'
  prScanningEnabled: boolean
}

interface IntegrationsSettingsDialogProps {
  vendor?: string
  trigger?: React.ReactNode
  onSave?: (repositories: Repository[]) => void
  repositories?: Repository[]
  onOpen?: () => void
  isLoading?: boolean
  isRefreshing?: boolean
  onRefresh?: () => void
  onManagePermissions?: () => void
  installationId?: string
  organizationName?: string
  className?: string
}

// No default repositories - will be loaded from API

export function IntegrationsSettingsDialog({
  vendor,
  trigger,
  onSave,
  repositories: externalRepos,
  onOpen,
  isLoading,
  isRefreshing: externalIsRefreshing,
  onRefresh,
  onManagePermissions,
}: IntegrationsSettingsDialogProps) {
  const [repositories, setRepositories] = useState<Repository[]>([])
  const [isOpen, setIsOpen] = useState(false)
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false)
  const [isSyncing, setIsSyncing] = useState(false)
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(null)

  useEffect(() => {
    if (externalRepos && externalRepos.length > 0) {
      setRepositories(externalRepos)
      setHasLoadedOnce(true)
    }
  }, [externalRepos])

  useEffect(() => {
    if (isOpen && onOpen) {
      onOpen()
    }
  }, [isOpen, onOpen])

  const handleToggleChange = (repositoryId: string, enabled: boolean) => {
    setRepositories((prev) =>
      prev.map((repo) => (repo.id === repositoryId ? { ...repo, prScanningEnabled: enabled } : repo)),
    )
  }

  const handleRefresh = async () => {
    if (onRefresh) {
      onRefresh()
    }
  }

  const handleSyncRepositories = async () => {
    setIsSyncing(true)
    try {
      const response = await fetch('/api/github/sync/repositories', {
        method: 'POST',
      })

      if (response.ok) {
        const data = await response.json()
        setRepositories(data.repositories)
        setLastSyncTime(data.syncedAt)
        setHasLoadedOnce(true)
        toast.success(`Synced ${data.count} repositories from GitHub`)
      } else {
        toast.error('Failed to sync repositories')
      }
    } catch (error) {
      console.error('Error syncing repositories:', error)
      toast.error('Failed to sync repositories')
    } finally {
      setIsSyncing(false)
    }
  }

  const handleSyncPullRequests = async () => {
    setIsSyncing(true)
    try {
      // Get enabled repositories
      const enabledRepos = repositories.filter((repo) => repo.prScanningEnabled).map((repo) => repo.name)

      if (enabledRepos.length === 0) {
        toast.warning('No repositories have PR scanning enabled')
        return
      }

      const response = await fetch('/api/github/sync/pull-requests', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ repositories: enabledRepos }),
      })

      if (response.ok) {
        const data = await response.json()
        toast.success(`Synced ${data.count} open pull requests`)
      } else {
        toast.error('Failed to sync pull requests')
      }
    } catch (error) {
      console.error('Error syncing pull requests:', error)
      toast.error('Failed to sync pull requests')
    } finally {
      setIsSyncing(false)
    }
  }

  const handleConfigurePermissions = () => {
    if (onManagePermissions) {
      onManagePermissions()
    }
  }

  const handleSave = () => {
    onSave?.(repositories)
    setIsOpen(false)
  }

  const handleCancel = () => {
    // Don't reset repositories on cancel - keep the fetched data
    setIsOpen(false)
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent
        showCloseButton={false}
        className="border-surface-tertiary bg-surface-tertiary p-6 text-white sm:max-w-4xl">
        <DialogHeader className="space-y-4">
          <div className="flex items-center justify-between">
            <DialogTitle className="text-lg font-semibold text-white">{vendor} settings</DialogTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleCancel}
              className="hover:bg-surface-hover h-6 w-6 p-0 text-white">
              <X className="h-4 w-4" />
            </Button>
          </div>
          <p className="text-sm text-white">Select which {vendor} repositories you want CodeScout to evaluate.</p>
        </DialogHeader>

        <div className="space-y-6">
          {/* Action Buttons */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-x-2">
              <Button
                onClick={handleRefresh}
                variant="outline"
                disabled={externalIsRefreshing || isLoading}
                className="border-border-secondary hover:bg-surface-hover bg-transparent text-white">
                <RefreshCw className={`mr-2 h-4 w-4 ${externalIsRefreshing ? 'animate-spin' : ''}`} />
                {externalIsRefreshing ? 'Refreshing...' : 'Refresh'}
              </Button>
              <Button
                onClick={handleConfigurePermissions}
                variant="ghost"
                className="hover:bg-surface-hover text-white">
                Configure repo permissions in {vendor}
                <ExternalLink className="ml-2 h-4 w-4" />
              </Button>
            </div>
            <div className="flex items-center gap-x-2">
              <Button
                onClick={handleSyncRepositories}
                variant="outline"
                disabled={isSyncing}
                className="border-border-secondary hover:bg-surface-hover bg-transparent text-white">
                <Database className={`mr-2 h-4 w-4 ${isSyncing ? 'animate-pulse' : ''}`} />
                {isSyncing ? 'Syncing...' : 'Sync Repos'}
              </Button>
              <Button
                onClick={handleSyncPullRequests}
                variant="outline"
                className="border-border-secondary hover:bg-surface-hover bg-transparent text-white">
                <GitPullRequest className="mr-2 h-4 w-4" />
                Sync Open PRs
              </Button>
            </div>
          </div>

          {/* Last sync info */}
          {lastSyncTime && (
            <div className="text-xs text-gray-400">Last synced: {new Date(lastSyncTime).toLocaleString()}</div>
          )}

          {/* Repository Table */}
          <div className="w-full">
            <Table className="border-border-primary [border-collapse:separate] [border-spacing:0] rounded-lg border">
              <TableHeader>
                <TableRow>
                  <TableHead className="border-border-primary text-text-secondary w-[30%] rounded-tl-md border-b px-4 py-5 text-sm font-semibold">
                    Repository
                  </TableHead>
                  <TableHead className="border-border-primary text-text-secondary w-[35%] border-b px-4 py-5 text-sm font-semibold">
                    Description
                  </TableHead>
                  <TableHead className="border-border-primary text-text-secondary w-[15%] border-b px-4 py-5 text-sm font-semibold">
                    Visibility
                  </TableHead>
                  <TableHead className="border-border-primary text-text-secondary w-[20%] rounded-tr-md border-b px-4 py-5 text-center text-sm font-semibold">
                    Enable PR scanning
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading || (!hasLoadedOnce && repositories.length === 0) ? (
                  <TableRow>
                    <TableCell
                      colSpan={4}
                      className="border-border-primary border-b px-4 py-8 text-center text-sm font-normal text-white">
                      Loading repositories...
                    </TableCell>
                  </TableRow>
                ) : repositories.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={4}
                      className="border-border-primary border-b px-4 py-8 text-center text-sm font-normal text-white">
                      No repositories found. Please check your GitHub App installation.
                    </TableCell>
                  </TableRow>
                ) : (
                  <>
                    {repositories.map((repository) => (
                      <TableRow key={repository.id} className="hover:bg-[#171E22]">
                        <TableCell className="border-border-primary border-b px-4 py-5 text-sm font-normal text-white">
                          <span className="font-medium">{repository.name}</span>
                        </TableCell>
                        <TableCell className="border-border-primary border-b px-4 py-5 text-sm font-normal text-white">
                          {repository.description}
                        </TableCell>
                        <TableCell className="border-border-primary border-b px-4 py-5 text-sm font-normal text-white">
                          <span className="capitalize">{repository.visibility}</span>
                        </TableCell>
                        <TableCell className="border-border-primary border-b px-4 py-5 text-center text-sm font-normal">
                          <div className="relative inline-block">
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

          {/* Separator */}
          <ModalBottomSeparator />

          {/* Bottom Action Buttons */}
          <div className="flex items-center justify-end space-x-3 pt-6">
            <Button
              onClick={handleCancel}
              variant="ghost"
              className="border-border-secondary hover:bg-surface-hover bg-transparent text-white">
              Cancel
            </Button>
            <Button onClick={handleSave} className="text-text-dark hover:bg-text-muted bg-white">
              Save
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
