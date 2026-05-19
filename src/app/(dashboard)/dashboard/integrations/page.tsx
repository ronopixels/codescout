'use client'
import { toast } from 'sonner'
import { useEffect } from 'react'
import { useSearchParams } from 'next/navigation'
import UpgradeAlert from '@/components/common/upgrade-alert'
import { useGitHubContext } from '@/contexts/github-context'
import { useOrganizationContext } from '@/contexts/organization-context'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { IntegrationsTable, GitHubOverview, GitHubConnectionHelper } from '@/components/integrations'

export default function IntegrationsPage() {
  const { currentOrganization } = useOrganizationContext()
  const { isConnected: isGitHubConnected, repositories, checkConnection } = useGitHubContext()
  const searchParams = useSearchParams()

  useEffect(() => {
    // Handle GitHub App callback parameters
    const handleCallbackParams = () => {
      const success = searchParams.get('success')
      const error = searchParams.get('error')
      const message = searchParams.get('message')

      if (success === 'github_connected') {
        toast.success(message || 'GitHub App connected successfully!')
        // Clear URL parameters
        window.history.replaceState({}, '', '/dashboard/integrations')
      } else if (error) {
        toast.error(message || 'Failed to connect GitHub App')
        // Clear URL parameters
        window.history.replaceState({}, '', '/dashboard/integrations')
      }
    }

    handleCallbackParams()
  }, [searchParams])

  // Handle GitHub App callback messages
  useEffect(() => {
    // Check for manual installation check (for localhost development)
    if (searchParams.get('manual_check') === 'true') {
      const pendingOrgId = localStorage.getItem('pending_github_installation')
      if (pendingOrgId && pendingOrgId === currentOrganization?.id) {
        toast.info('Checking for GitHub App installation...')
        localStorage.removeItem('pending_github_installation')

        // Force refresh the connection status
        checkConnection().finally(() => {
          setTimeout(() => {
            window.location.replace('/dashboard/integrations')
          }, 2000)
        })
      }
    }

    // Check for success message
    if (searchParams.get('github_connected') === 'true') {
      const installationId = searchParams.get('installation_id')
      const action = searchParams.get('action')

      if (action === 'update') {
        toast.success('GitHub App configuration updated successfully!')
      } else {
        toast.success('GitHub App connected successfully! Syncing repositories...')
      }

      // Refresh the GitHub context and redirect
      checkConnection().finally(() => {
        setTimeout(() => {
          window.location.replace('/dashboard/integrations')
        }, 1000)
      })
    }

    // Check for error messages
    const error = searchParams.get('error')
    const message = searchParams.get('message')

    if (error) {
      switch (error) {
        case 'unauthorized':
          toast.error('Please log in to connect GitHub App')
          break
        case 'missing_installation_id':
          toast.error('GitHub App installation failed - missing installation ID')
          break
        case 'no_organization':
          toast.error('No organization found. Please create or join an organization first.')
          break
        case 'access_denied':
          toast.error('Access denied to organization')
          break
        case 'duplicate_installation':
          if (message) {
            toast.error(decodeURIComponent(message))
          } else {
            toast.error('GitHub App is already connected to another organization')
          }
          break
        case 'save_failed':
          toast.error('Failed to save GitHub integration')
          break
        case 'callback_failed':
          toast.error('GitHub App callback failed')
          break
        default:
          toast.error('GitHub App connection failed')
      }

      // Clean up URL parameters
      setTimeout(() => {
        window.history.replaceState({}, '', '/dashboard/integrations')
      }, 100)
    }
  }, [searchParams])

  return (
    <section className="space-y-6 px-6">
      {/* Informational Banner */}
      <UpgradeAlert />

      {/* Main Content */}
      <Tabs defaultValue={isGitHubConnected ? 'overview' : 'integrations'} className="space-y-6">
        <TabsList className="border-border-primary bg-surface-tertiary">
          <TabsTrigger value="overview" className="data-[state=active]:bg-surface-hover text-white">
            Overview
          </TabsTrigger>
          <TabsTrigger value="integrations" className="data-[state=active]:bg-surface-hover text-white">
            Manage Integrations
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          {isGitHubConnected && repositories.length > 0 ? (
            <GitHubOverview />
          ) : (
            <div className="space-y-6">
              <div className="bg-surface-secondary rounded-lg p-6 text-center">
                <h3 className="mb-2 text-lg font-semibold text-white">GitHub Integration</h3>
                <p className="text-text-secondary mb-4">
                  Connect your GitHub account to start scanning pull requests and managing repository settings.
                </p>
              </div>
              <GitHubConnectionHelper />
            </div>
          )}
        </TabsContent>

        <TabsContent value="integrations" className="space-y-6">
          <div className="space-y-6">
            <IntegrationsTable />
            {!isGitHubConnected && (
              <div className="bg-surface-secondary rounded-lg p-6">
                <h3 className="mb-4 text-lg font-semibold text-white">GitHub Setup</h3>
                <GitHubConnectionHelper />
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </section>
  )
}
