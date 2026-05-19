'use client'
import Image from 'next/image'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import React, { useState, useEffect } from 'react'
import { ChevronsRight, Check } from 'lucide-react'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

interface Repository {
  id: string
  name: string
  description: string
  visibility: 'private' | 'public'
  prScanningEnabled: boolean
}

const defaultRepositories: Repository[] = [
  {
    id: '1',
    name: 'kale-health/api-server',
    description: 'Core API and auth service',
    visibility: 'private',
    prScanningEnabled: true,
  },
  {
    id: '2',
    name: 'kale-health/web-dashboard',
    description: 'Staff-facing frontend app',
    visibility: 'private',
    prScanningEnabled: true,
  },
  {
    id: '3',
    name: 'kale-health/marketing-site',
    description: 'Public website & landing pages',
    visibility: 'public',
    prScanningEnabled: true,
  },
  {
    id: '4',
    name: 'kale-health/dev-tools',
    description: 'Internal CI/CD helpers',
    visibility: 'private',
    prScanningEnabled: true,
  },
  {
    id: '5',
    name: 'kale-health/analytics-service',
    description: 'Data pipeline for dashboards',
    visibility: 'private',
    prScanningEnabled: true,
  },
]

const ReadyToGoPage = () => {
  const [repositories, setRepositories] = useState<Repository[]>(defaultRepositories)
  const [isLoading, setIsLoading] = useState(false)
  const [isFetchingRepos, setIsFetchingRepos] = useState(true)
  const router = useRouter()
  const { data: session } = useSession()

  useEffect(() => {
    // Setup organization and fetch repositories
    const setupAndFetchRepos = async () => {
      if (!session?.user) {
        setIsFetchingRepos(false)
        return
      }

      try {
        // First, ensure user has an organization
        const setupResponse = await fetch('/api/auth/setup-organization', {
          method: 'POST',
        })

        if (!setupResponse.ok) {
          console.error('Failed to setup organization')
          setIsFetchingRepos(false)
          return
        }

        // Then try to fetch GitHub repositories
        const response = await fetch('/api/github/repositories')
        if (response.ok) {
          const data = await response.json()
          if (data.repositories && data.repositories.length > 0) {
            setRepositories(
              data.repositories.map((repo: any) => ({
                id: repo.id,
                name: repo.full_name || repo.name,
                description: repo.description || 'No description',
                visibility: repo.visibility || 'private',
                prScanningEnabled: true,
              })),
            )
          }
        }
      } catch (error) {
        console.log('Could not fetch GitHub repositories, using defaults')
      } finally {
        setIsFetchingRepos(false)
      }
    }

    setupAndFetchRepos()
  }, [session])

  const handleToggleChange = (repositoryId: string, enabled: boolean) => {
    setRepositories((prev) =>
      prev.map((repo) => (repo.id === repositoryId ? { ...repo, prScanningEnabled: enabled } : repo)),
    )
  }

  const handleStartScanning = async () => {
    setIsLoading(true)
    try {
      // Save repository settings
      const response = await fetch('/api/github/repositories/settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ repositories }),
      })

      if (response.ok) {
        toast.success('Repository settings saved!')
        router.push('/dashboard')
      } else {
        toast.error('Failed to save settings')
      }
    } catch (error) {
      toast.error('An error occurred')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <section className="bg-surface-primary relative flex min-h-screen items-center justify-center p-6">
      <div className="mx-auto max-w-6xl">
        {/* Header */}
        <div className="mb-8">
          <h1 className="mb-2 text-center text-2xl font-normal text-white">You're almost ready to go</h1>
        </div>

        {/* Repository Table */}
        <div className="bg-surface-secondary rounded-lg p-6">
          <p className="mb-6 text-sm leading-5 text-white">
            Toggle off any GitHub repositories you don't want CodeScout to evaluate.
          </p>
          <div className="w-full">
            <Table className="border-border-primary [border-collapse:separate] [border-spacing:0] rounded-lg border">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="border-border-primary text-text-secondary w-[30%] rounded-tl-md border-b px-4 py-5 text-sm font-semibold">
                    Repository
                  </TableHead>
                  <TableHead className="border-border-primary text-text-secondary w-[35%] border-b px-4 py-5 text-sm font-semibold">
                    Description
                  </TableHead>
                  <TableHead className="border-border-primary text-text-secondary w-[20%] border-b px-4 py-5 text-sm font-semibold">
                    Visibility
                  </TableHead>
                  <TableHead className="w-[15% border-border-primary text-text-secondary border-b px-4 py-5 text-center text-sm font-semibold">
                    Enable PR scanning
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isFetchingRepos ? (
                  <TableRow>
                    <TableCell
                      colSpan={4}
                      className="border-border-primary border-b px-4 py-8 text-center text-sm font-normal text-white">
                      Loading repositories...
                    </TableCell>
                  </TableRow>
                ) : (
                  repositories.map((repository, idx) => {
                    const isLast = idx === repositories.length - 1
                    return (
                      <TableRow key={repository.id}>
                        <TableCell
                          className={cn(
                            'px-4 py-5 text-sm font-normal text-white',
                            isLast ? 'border-none' : 'border-border-primary border-b',
                          )}>
                          <span className="font-medium">{repository.name}</span>
                        </TableCell>
                        <TableCell
                          className={cn(
                            'px-4 py-5 text-sm font-normal text-white',
                            isLast ? 'border-none' : 'border-border-primary border-b',
                          )}>
                          {repository.description}
                        </TableCell>
                        <TableCell
                          className={cn(
                            'px-4 py-5 text-sm font-normal text-white',
                            isLast ? 'border-none' : 'border-border-primary border-b',
                          )}>
                          {repository.visibility}
                        </TableCell>
                        <TableCell
                          className={cn(
                            'px-4 py-5 text-center text-sm font-normal text-white',
                            isLast ? 'border-none' : 'border-border-primary border-b',
                          )}>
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
                    )
                  })
                )}
              </TableBody>
            </Table>
          </div>

          {/* Action Button */}
          <div className="mt-6 flex justify-end">
            <Button
              onClick={handleStartScanning}
              disabled={isLoading || isFetchingRepos}
              className="text-text-dark hover:bg-text-muted bg-white px-8 py-6 text-base font-medium disabled:opacity-50">
              {isLoading ? 'Saving...' : 'Next'} <ChevronsRight />
            </Button>
          </div>
        </div>
      </div>

      {/* CodeScout Logo at bottom */}
      <div className="absolute bottom-10">
        <Image src="/images/logo/codescout.svg" alt="CodeScout" width={108} height={18} />
      </div>
    </section>
  )
}

export default ReadyToGoPage
