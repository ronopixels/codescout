import Image from 'next/image'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { Button } from '../ui/button'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { GitHubSettingsDialog } from './github-settings-dialog'
import { useOrganizationContext } from '@/contexts/organization-context'
import { useGitHubContext } from '@/contexts/github-context'
import { ExternalLink, Settings, Loader2 } from 'lucide-react'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

interface Integration {
  id: string
  vendor: string
  logo: string
  hasSettings?: boolean
  isConnected?: boolean
  isComingSoon?: boolean
  installationId?: string
  organizationName?: string
}

interface IntegrationsTableProps {
  data?: Integration[]
  className?: string
}

const defaultData: Integration[] = [
  {
    id: '1',
    vendor: 'Github',
    logo: '/images/social/github.png',
    hasSettings: true,
    isConnected: false,
    isComingSoon: false,
  },
  {
    id: '2',
    vendor: 'Bitbucket',
    logo: '/images/social/bitbucket.svg',
    hasSettings: true,
    isConnected: false,
    isComingSoon: true,
  },
  {
    id: '3',
    vendor: 'Gitlab',
    logo: '/images/social/gitlab.svg',
    hasSettings: true,
    isConnected: false,
    isComingSoon: true,
  },
  {
    id: '4',
    vendor: 'Azure Devops',
    logo: '/images/social/azure-devops.svg',
    hasSettings: false,
    isConnected: false,
    isComingSoon: true,
  },
]

export function IntegrationsTable({ data = defaultData, className = '' }: IntegrationsTableProps) {
  const router = useRouter()
  const { currentOrganization } = useOrganizationContext()
  const { isConnected, isLoading, integration, installations } = useGitHubContext()
  const [integrations, setIntegrations] = useState<Integration[]>(data)

  // Update integrations when GitHub context changes
  useEffect(() => {
    setIntegrations((prev) =>
      prev.map((item) =>
        item.vendor === 'Github'
          ? {
              ...item,
              isConnected,
              installationId: integration?.installationId,
              organizationName: installations[0]?.account?.login,
            }
          : item,
      ),
    )
  }, [isConnected, integration, installations])

  const handleManageGitHub = () => {
    if (!currentOrganization?.id) {
      toast.error('Please select an organization first')
      return
    }
    router.push('/dashboard/integrations/github')
  }

  return (
    <section className={cn('bg-surface-secondary rounded-lg p-6', className)}>
      <div className="flex flex-col items-start gap-y-6">
        <div className="flex w-full items-center justify-start">
          <h2 className="text-base font-semibold text-white">Integrations</h2>
        </div>

        {/* Table */}
        <div className="w-full">
          <Table className="border-border-primary [border-collapse:separate] [border-spacing:0] rounded-lg border">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="border-border-primary text-text-secondary w-[85%] rounded-tl-md border-b px-4 py-5 text-sm font-semibold">
                  Vendor
                </TableHead>
                <TableHead className="border-border-primary text-text-secondary w-[10%] border-b px-4 py-5 text-sm font-semibold"></TableHead>
                <TableHead className="border-border-primary text-text-secondary w-[5%] border-b px-4 py-5 text-center text-sm font-semibold"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {integrations.map((integration, idx) => {
                const isLast = idx === integrations.length - 1
                return (
                  <TableRow key={integration.id}>
                    <TableCell
                      className={cn(
                        'px-4 py-5 text-sm font-normal text-white',
                        isLast ? 'border-none' : 'border-border-primary border-b',
                      )}>
                      <div className="flex items-center gap-3">
                        <Image
                          src={integration.logo}
                          alt={`${integration.vendor} logo`}
                          className="h-8 w-8"
                          width={32}
                          height={32}
                        />
                        <span>{integration.vendor}</span>
                      </div>
                    </TableCell>
                    <TableCell
                      className={cn(
                        'px-4 py-5 text-sm font-normal text-white',
                        isLast ? 'border-none' : 'border-border-primary border-b',
                      )}>
                      {isLoading && integration.vendor === 'Github' ? (
                        <div className="flex items-center gap-2 text-gray-400">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>Checking...</span>
                        </div>
                      ) : integration.isComingSoon ? (
                        <span className="text-gray-500">Coming Soon</span>
                      ) : integration.vendor === 'Github' ? (
                        <button
                          onClick={handleManageGitHub}
                          className="flex cursor-pointer items-center gap-2 text-white hover:text-gray-300">
                          <span>Manage</span>
                          <ExternalLink className="h-4 w-4" />
                        </button>
                      ) : (
                        <div className="hover:text-text-muted flex cursor-not-allowed items-center gap-2 text-white">
                          <span>Manage</span>
                          <ExternalLink className="h-4 w-4" />
                        </div>
                      )}
                    </TableCell>
                    <TableCell
                      className={cn(
                        'px-4 py-5 text-sm font-normal text-white',
                        isLast ? 'border-none' : 'border-border-primary border-b',
                      )}>
                      {integration.hasSettings &&
                        !integration.isComingSoon &&
                        integration.isConnected &&
                        !isLoading &&
                        integration.vendor === 'Github' && (
                          <GitHubSettingsDialog
                            trigger={
                              <Button variant="ghost">
                                <Settings className="!h-6 !w-6" />
                              </Button>
                            }
                            onSave={(repos) => {
                              console.log('Saved repositories:', repos)
                              toast.success('Repository settings saved')
                            }}
                          />
                        )}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      </div>
    </section>
  )
}
