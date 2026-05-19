'use client'

import { toast } from 'sonner'
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useGitHubContext } from '@/contexts/github-context'
import { useOrganizationContext } from '@/contexts/organization-context'
import { AlertCircle, CheckCircle, ExternalLink, RefreshCw, Zap } from 'lucide-react'

export function GitHubConnectionHelper() {
  const { currentOrganization } = useOrganizationContext()
  const {
    isConnected,
    isLoading,
    isConnecting,
    integration,
    installations,
    repositories,
    error,
    syncInstallations,
    connectInstallation,
    syncRepositories,
  } = useGitHubContext()

  const [isManualSyncing, setIsManualSyncing] = useState(false)

  // Auto-connect if installations are available but not connected
  useEffect(() => {
    console.log('🔍 Auto-connect check:', {
      isConnected,
      installations: installations.length,
      isConnecting,
      isLoading,
      shouldAutoConnect: !isConnected && installations.length > 0 && !isConnecting && !isLoading,
    })

    if (!isConnected && installations.length > 0 && !isConnecting && !isLoading) {
      console.log('🚀 Triggering auto-connect...')
      handleAutoConnect()
    }
  }, [installations, isConnected, isConnecting, isLoading])

  const handleAutoConnect = async () => {
    if (installations.length === 0) return

    const firstInstallation = installations[0]
    console.log(`🔗 Auto-connecting installation: ${firstInstallation.account.login}`)

    try {
      const success = await connectInstallation(firstInstallation.id.toString())
      if (success) {
        // Auto-sync repositories after connection
        await syncRepositories()
      }
    } catch (error) {
      console.error('Auto-connect failed:', error)
    }
  }

  const handleManualSync = async () => {
    setIsManualSyncing(true)
    try {
      const success = await syncInstallations()
      if (success) {
        toast.success('Installations synced successfully')
      }
    } catch (error) {
      console.error('Manual sync failed:', error)
    } finally {
      setIsManualSyncing(false)
    }
  }

  const handleInstallGitHubApp = () => {
    const githubAppName = process.env.NEXT_PUBLIC_GITHUB_APP_NAME || 'codescout'
    const installUrl = `https://github.com/apps/${githubAppName}/installations/new`

    // Store organization context for callback
    if (currentOrganization?.id) {
      localStorage.setItem('pending_github_installation', currentOrganization.id)
    }

    window.open(installUrl, '_blank')
  }

  const getConnectionStatus = () => {
    if (isLoading) return { status: 'loading', message: 'Checking connection...', color: 'bg-gray-500' }
    if (error) return { status: 'error', message: error, color: 'bg-red-500' }
    if (isConnected && repositories.length > 0) {
      return {
        status: 'connected',
        message: `Connected to ${integration?.metadata?.account?.login || 'GitHub'} (${repositories.length} repos)`,
        color: 'bg-green-500',
      }
    }
    if (isConnected && repositories.length === 0) {
      return {
        status: 'connected-no-repos',
        message: 'Connected but no repositories found',
        color: 'bg-yellow-500',
      }
    }
    if (installations.length > 0) {
      return {
        status: 'available',
        message: `${installations.length} installation(s) available`,
        color: 'bg-blue-500',
      }
    }
    return { status: 'not-connected', message: 'Not connected', color: 'bg-gray-500' }
  }

  const status = getConnectionStatus()

  if (isConnected && repositories.length > 0) {
    // Already connected and working
    return (
      <div className="rounded-lg border border-green-500/20 bg-green-500/10 p-4">
        <div className="flex items-center gap-3">
          <CheckCircle className="h-5 w-5 text-green-400" />
          <div className="flex-1">
            <h3 className="font-medium text-green-400">GitHub Connected</h3>
            <p className="text-sm text-green-300">{repositories.length} repositories available for scanning</p>
          </div>
          <Badge variant="outline" className="border-green-500 text-green-400">
            {integration?.metadata?.account?.login}
          </Badge>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Status Display */}
      <div className="rounded-lg border border-gray-600 bg-gray-800/50 p-4">
        <div className="flex items-center gap-3">
          <div className={`h-3 w-3 rounded-full ${status.color}`} />
          <div className="flex-1">
            <h3 className="font-medium text-white">GitHub Integration Status</h3>
            <p className="text-sm text-gray-300">{status.message}</p>
            {/* Debug info */}
            <p className="mt-1 text-xs text-gray-500">
              Debug: Connected={isConnected.toString()}, Loading={isLoading.toString()}, Connecting=
              {isConnecting.toString()}, Installations={installations.length}
            </p>
          </div>
        </div>
      </div>

      {/* Error Display */}
      {error && (
        <div className="rounded-lg border border-red-500/20 bg-red-500/10 p-4">
          <div className="flex items-center gap-3">
            <AlertCircle className="h-5 w-5 text-red-400" />
            <div className="flex-1">
              <h3 className="font-medium text-red-400">Connection Error</h3>
              <p className="text-sm text-red-300">{error}</p>
            </div>
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-wrap gap-3">
        {/* Install GitHub App */}
        {!isConnected && installations.length === 0 && (
          <Button onClick={handleInstallGitHubApp} disabled={isLoading} className="flex items-center gap-2">
            <ExternalLink className="h-4 w-4" />
            Install GitHub App
          </Button>
        )}

        {/* Manual Sync */}
        <Button
          onClick={handleManualSync}
          disabled={isManualSyncing || isLoading}
          variant="outline"
          className="flex items-center gap-2">
          <RefreshCw className={`h-4 w-4 ${isManualSyncing ? 'animate-spin' : ''}`} />
          {isManualSyncing ? 'Syncing...' : 'Manual Sync'}
        </Button>

        {/* Connect Installation */}
        {installations.length > 0 && !isConnected && (
          <Button
            onClick={() => handleAutoConnect()}
            disabled={isConnecting || isLoading}
            className="flex items-center gap-2">
            <Zap className="h-4 w-4" />
            {isConnecting ? 'Connecting...' : `Connect ${installations[0]?.account?.login}`}
          </Button>
        )}

        {/* Manual Connect (always visible for debugging) */}
        {installations.length > 0 && (
          <Button
            onClick={() => {
              console.log('🔧 Manual connect triggered')
              handleAutoConnect()
            }}
            disabled={isConnecting || isLoading}
            variant="outline"
            className="flex items-center gap-2">
            <Zap className="h-4 w-4" />
            Force Connect
          </Button>
        )}

        {/* Sync Repositories */}
        {isConnected && (
          <Button onClick={syncRepositories} disabled={isLoading} variant="outline" className="flex items-center gap-2">
            <RefreshCw className="h-4 w-4" />
            Sync Repositories
          </Button>
        )}
      </div>

      {/* Available Installations */}
      {installations.length > 0 && (
        <div className="rounded-lg border border-gray-600 bg-gray-800/30 p-4">
          <h4 className="mb-2 font-medium text-white">Available GitHub Installations</h4>
          <div className="space-y-2">
            {installations.map((installation) => (
              <div key={installation.id} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="h-2 w-2 rounded-full bg-blue-400" />
                  <span className="text-sm text-gray-300">{installation.account.login}</span>
                  <Badge variant="outline" className="text-xs">
                    {installation.account.type}
                  </Badge>
                </div>
                {!isConnected && (
                  <Button
                    onClick={() => connectInstallation(installation.id.toString())}
                    disabled={isConnecting}
                    size="sm"
                    variant="outline">
                    Connect
                  </Button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Instructions */}
      <div className="rounded-lg border border-gray-600 bg-gray-800/30 p-4 text-sm text-gray-300">
        <h4 className="mb-2 font-medium text-white">Setup Instructions</h4>
        <ol className="space-y-1 text-sm">
          <li>1. Install the GitHub App on your GitHub account/organization</li>
          <li>2. Select the repositories you want to connect</li>
          <li>3. Use "Manual Sync" if the connection doesn't appear automatically</li>
          <li>4. Configure repository settings in the GitHub Settings dialog</li>
        </ol>
      </div>
    </div>
  )
}
