'use client'

import { useState } from 'react'
import { cn } from '@/lib/utils'
import { Check, Settings } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { EditOrganizationsDialog } from './edit-organizations-dialog'
import { OrganizationAvatar } from '@/components/ui/organization-avatar'
import { useOrganizationContext } from '@/contexts/organization-context'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

export const OrganizationSelector = () => {
  const [open, setOpen] = useState(false)
  const { organizations, currentOrganization, isLoadingOrganizations, switchOrganization, refreshOrganizations } =
    useOrganizationContext()

  // Move dialog state outside of popover
  const [dialogOpen, setDialogOpen] = useState(false)

  const handleOrganizationSwitch = async (organizationId: string) => {
    console.log('🔄 Organization switch requested - from:', currentOrganization?.name, 'to ID:', organizationId)

    if (organizationId === currentOrganization?.id) {
      setOpen(false)
      return
    }

    const result = await switchOrganization(organizationId)
    console.log('🔄 Organization switch result:', result)

    if (result.success) {
      setOpen(false)
    }
  }

  if (isLoadingOrganizations || !currentOrganization) {
    return (
      <div className="px-6 py-4">
        <div className="flex items-center space-x-3">
          <div className="bg-surface-active h-8 w-8 animate-pulse rounded-full" />
          <div className="min-w-0 flex-1">
            <div className="bg-surface-active mb-1 h-4 animate-pulse rounded" />
            <div className="bg-surface-active h-3 w-2/3 animate-pulse rounded" />
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="px-3">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="ghost"
            className="hover:bg-surface-secondary/85 h-auto w-full justify-start space-x-2 border-none px-3 py-2 transition-colors">
            <div className="flex w-full items-center space-x-3">
              <OrganizationAvatar
                name={currentOrganization.name}
                slug={currentOrganization.slug}
                logo={currentOrganization.logoUrl}
                className="h-6 w-6"
              />
              <div className="min-w-0 flex-1 text-left">
                <p className="text-text-primary truncate text-sm font-medium">{currentOrganization.name}</p>
              </div>
            </div>
          </Button>
        </PopoverTrigger>

        <PopoverContent className="w-60 p-0" align="start" side="bottom" sideOffset={5}>
          <div className="px-3 py-3">
            {/* Organizations List */}
            <div className="space-y-1">
              {organizations.map((org) => (
                <Button
                  key={org.id}
                  variant="ghost"
                  className={cn(
                    'h-auto w-full justify-start space-x-3 rounded-md border-none p-2 outline-none focus:ring-0 focus:outline-none focus-visible:ring-0 focus-visible:outline-none',
                    'hover:bg-surface-hover transition-colors',
                    org.id === currentOrganization.id && 'bg-surface-hover',
                  )}
                  onClick={() => handleOrganizationSwitch(org.id)}>
                  <OrganizationAvatar name={org.name} slug={org.slug} logo={org.logoUrl} className="h-6 w-6" />
                  <div className="min-w-0 flex-1 text-left">
                    <p className="text-text-primary truncate text-sm font-medium">{org.name}</p>
                  </div>
                  {org.id === currentOrganization.id && <Check className="h-6 w-6 shrink-0 text-white" />}
                </Button>
              ))}
            </div>

            {/* Separator */}
            <Separator className="bg-border-accent/20 my-2" />

            {/* Edit Organizations Button */}
            <Button
              variant="ghost"
              className="hover:bg-surface-hover text-text-accent/60 hover:text-text-primary h-auto w-full justify-start space-x-3"
              onClick={() => {
                setOpen(false)
                setDialogOpen(true)
              }}>
              <Settings size={20} className="flex-shrink-0" style={{ minWidth: '20px', minHeight: '20px' }} />
              <p className="text-sm font-medium text-white">Edit organizations</p>
            </Button>
          </div>
        </PopoverContent>
      </Popover>

      {/* Edit Organizations Dialog - Outside of popover */}
      <EditOrganizationsDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onSave={async () => {
          await refreshOrganizations()
          setDialogOpen(false)
        }}
      />
    </div>
  )
}
