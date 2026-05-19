'use client'

import Image from 'next/image'
import { toast } from 'sonner'
import { useState, useEffect } from 'react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { useOrganizationContext } from '@/contexts/organization-context'
import { X, Plus, Image as ImageIcon, Trash2, Loader2 } from 'lucide-react'
import { ModalBottomSeparator } from '@/components/common/modal-bottom-separator'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'

interface Organization {
  id: string
  name: string
  slug: string
  logoUrl?: string | null
  subscriptionPlan?: string
  isActive?: boolean
}

interface EditOrganizationsDialogProps {
  trigger?: React.ReactNode
  onSave?: () => void
  onOpen?: () => void
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

export function EditOrganizationsDialog({ trigger, onSave, onOpen, open, onOpenChange }: EditOrganizationsDialogProps) {
  const { organizations, refreshOrganizations } = useOrganizationContext()
  const [internalIsOpen, setInternalIsOpen] = useState(false)

  // Use external open state if provided, otherwise use internal state
  const isOpen = open !== undefined ? open : internalIsOpen
  const setIsOpen = onOpenChange || setInternalIsOpen
  const [isLoading, setIsLoading] = useState(false)
  const [editingOrganizations, setEditingOrganizations] = useState<Organization[]>([])
  const [newOrganizations, setNewOrganizations] = useState<
    Array<{
      id: string
      name: string
      logoFile: File | null
      logoUrl: string | null
    }>
  >([])

  // Initialize editing organizations when dialog opens
  useEffect(() => {
    if (isOpen) {
      setEditingOrganizations([...organizations])
      setNewOrganizations([])
      onOpen?.()
    }
  }, [isOpen, organizations, onOpen])

  const handleOrganizationNameChange = (id: string, name: string) => {
    setEditingOrganizations((prev) => prev.map((org) => (org.id === id ? { ...org, name } : org)))
  }

  const handleNewOrganizationNameChange = (id: string, name: string) => {
    setNewOrganizations((prev) => prev.map((org) => (org.id === id ? { ...org, name } : org)))
  }

  const handleLogoUpload = (id: string, event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) {
      // Convert file to base64 for persistence
      const reader = new FileReader()
      reader.onload = () => {
        const base64String = reader.result as string
        setEditingOrganizations((prev) => prev.map((org) => (org.id === id ? { ...org, logoUrl: base64String } : org)))
      }
      reader.readAsDataURL(file)
    }
  }

  const handleNewLogoUpload = (id: string, event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) {
      // Convert file to base64 for persistence
      const reader = new FileReader()
      reader.onload = () => {
        const base64String = reader.result as string
        setNewOrganizations((prev) =>
          prev.map((org) => (org.id === id ? { ...org, logoFile: file, logoUrl: base64String } : org)),
        )
      }
      reader.readAsDataURL(file)
    }
  }

  const handleReplaceLogo = (id: string) => {
    if (typeof window !== 'undefined') {
      document.getElementById(`logo-upload-${id}`)?.click()
    }
  }

  const handleNewReplaceLogo = (id: string) => {
    if (typeof window !== 'undefined') {
      document.getElementById(`new-logo-upload-${id}`)?.click()
    }
  }

  const handleDeleteLogo = (id: string) => {
    setEditingOrganizations((prev) => prev.map((org) => (org.id === id ? { ...org, logoUrl: null } : org)))
  }

  const handleNewDeleteLogo = (id: string) => {
    setNewOrganizations((prev) => prev.map((org) => (org.id === id ? { ...org, logoFile: null, logoUrl: null } : org)))
  }

  const handleDeleteOrganization = async (id: string) => {
    const organization = editingOrganizations.find((org) => org.id === id)
    const organizationName = organization?.name || 'this organization'

    // Show confirmation toast with action buttons
    toast(
      <div className="flex flex-col gap-2 rounded-lg p-6">
        <div className="text-base font-semibold">Delete Organization?</div>
        <div className="text-text-tertiary text-sm">
          Are you sure you want to delete "{organizationName}"? This action cannot be undone.
        </div>
        <div className="mt-2 flex gap-2">
          <button
            onClick={() => {
              toast.dismiss()
              performDeleteOrganization(id, organizationName)
            }}
            className="cursor-pointer rounded bg-red-500 px-3 py-1 text-sm text-white transition-colors hover:bg-red-600">
            Delete
          </button>
          <button
            onClick={() => {
              toast.dismiss()
              // Close the modal only when Cancel is clicked
              setIsOpen(false)
            }}
            className="cursor-pointer rounded bg-gray-500 px-3 py-1 text-sm text-white transition-colors hover:bg-gray-600">
            Cancel
          </button>
        </div>
      </div>,
      {
        duration: Infinity, // Don't auto-dismiss
        position: 'top-right',
        className: '!border-0 !rounded-lg !p-0',
      },
    )
  }

  const performDeleteOrganization = async (id: string, organizationName: string) => {
    toast.promise(
      new Promise(async (resolve, reject) => {
        try {
          const response = await fetch(`/api/user/organization?id=${id}`, {
            method: 'DELETE',
          })

          if (!response.ok) {
            throw new Error('Failed to delete organization')
          }

          // Call onSave to refresh the data in parent component
          onSave?.()

          // Don't close the modal automatically - let user decide when to close
          resolve('Organization deleted successfully')
        } catch (error) {
          console.error('Error deleting organization:', error)
          reject('Failed to delete organization')
        }
      }),
      {
        loading: `Deleting ${organizationName}...`,
        success: `${organizationName} deleted successfully`,
        error: `Failed to delete ${organizationName}`,
      },
    )
  }

  const handleAddOrganization = () => {
    const newId = `new-${Date.now()}`
    setNewOrganizations((prev) => [
      ...prev,
      {
        id: newId,
        name: '',
        logoFile: null,
        logoUrl: null,
      },
    ])
  }

  const handleRemoveNewOrganization = (id: string) => {
    setNewOrganizations((prev) => prev.filter((org) => org.id !== id))
  }

  const getLogoUrl = (logoUrl: string | null | undefined): string | null => {
    if (!logoUrl) return null

    // If it's already a base64 string, return it
    if (logoUrl.startsWith('data:image/')) {
      return logoUrl
    }

    // If it's a blob URL, return null (shouldn't happen now with our fix)
    if (logoUrl.startsWith('blob:')) {
      return null
    }

    // If it's a regular URL, return it
    return logoUrl
  }

  const handleSave = async () => {
    setIsLoading(true)
    try {
      // Update existing organizations
      for (const org of editingOrganizations) {
        const response = await fetch(`/api/user/organization?id=${org.id}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            name: org.name,
            logoUrl: org.logoUrl,
          }),
        })

        if (!response.ok) {
          throw new Error(`Failed to update organization: ${org.name}`)
        }
      }

      // Create new organizations
      for (const org of newOrganizations) {
        if (!org.name.trim()) continue

        // Use the logoUrl directly since it's already converted to base64
        const response = await fetch('/api/user/organization', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            organizationName: org.name.trim(),
            logoUrl: org.logoUrl,
          }),
        })

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}))
          throw new Error(`Failed to create organization: ${org.name} - ${errorData.error || 'Unknown error'}`)
        }
      }

      toast.success('Organizations updated successfully')
      onSave?.()
      setIsOpen(false)
    } catch (error) {
      console.error('Error saving organizations:', error)
      toast.error('Failed to save organizations')
    } finally {
      setIsLoading(false)
    }
  }

  const handleDismiss = () => {
    setIsOpen(false)
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent
        showCloseButton={false}
        className="border-surface-tertiary bg-surface-tertiary max-h-[80vh] overflow-y-auto p-6 text-white sm:max-w-[551px]">
        <DialogHeader className="space-y-4">
          <div className="flex items-center justify-between">
            <DialogTitle className="text-lg font-semibold text-white">Edit organizations</DialogTitle>
            <Button variant="ghost" onClick={handleDismiss} className="hover:bg-surface-hover h-10 w-10 p-0 text-white">
              <X className="h-6 w-6" />
            </Button>
          </div>
        </DialogHeader>

        <div className="space-y-6">
          {/* Existing Organizations */}
          {editingOrganizations.map((org) => (
            <div key={org.id} className="border-border-primary space-y-4 rounded-lg border p-4">
              {/* Organization Name */}
              <div>
                <label className="mb-2 block text-sm font-medium text-white">Organization name</label>
                <Input
                  type="text"
                  value={org.name}
                  onChange={(e) => handleOrganizationNameChange(org.id, e.target.value)}
                  className="h-10 bg-transparent text-white focus:border-white"
                />
              </div>

              {/* Organization Logo */}
              <div>
                <label className="mb-3 block text-sm font-medium text-white">Organization logo</label>
                <div className="flex items-start gap-4">
                  {/* Logo Display */}
                  <div className="flex h-[80px] w-[80px] items-center justify-center rounded-md border-[1px] border-dashed border-white bg-transparent">
                    {getLogoUrl(org.logoUrl) ? (
                      <Image
                        src={getLogoUrl(org.logoUrl)!}
                        alt="Organization logo"
                        width={48}
                        height={48}
                        className="rounded-md object-cover"
                      />
                    ) : (
                      <ImageIcon className="h-8 w-8" />
                    )}
                  </div>

                  {/* Logo Controls */}
                  <div className="flex-1">
                    <p className="text-text-secondary mb-2 text-sm">
                      Recommend a square asset, <br /> at least 48x48 px
                    </p>
                    <div className="flex gap-2">
                      <input
                        type="file"
                        id={`logo-upload-${org.id}`}
                        accept="image/*"
                        onChange={(e) => handleLogoUpload(org.id, e)}
                        className="hidden"
                      />
                      <Button
                        onClick={() => handleReplaceLogo(org.id)}
                        variant="outline"
                        className="hover:text-text-dark h-10 border-white bg-transparent text-white hover:bg-white">
                        Replace
                      </Button>
                      {org.logoUrl && (
                        <Button
                          onClick={() => handleDeleteLogo(org.id)}
                          variant="outline"
                          className="h-10 border-red-500 bg-transparent text-red-400 hover:bg-red-500 hover:text-white">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Delete Organization Button - Only show if more than 1 organization exists in database */}
              {editingOrganizations.length > 1 && (
                <Button
                  onClick={() => handleDeleteOrganization(org.id)}
                  variant="outline"
                  className="h-10 border-red-500 bg-transparent text-red-400 hover:bg-red-500 hover:text-white">
                  Delete organization
                </Button>
              )}
            </div>
          ))}

          {/* New Organizations */}
          {newOrganizations.map((org) => (
            <div key={org.id} className="border-border-primary space-y-4 rounded-lg border p-4">
              {/* Organization Name */}
              <div>
                <label className="mb-2 block text-sm font-medium text-white">Organization name</label>
                <Input
                  type="text"
                  value={org.name}
                  onChange={(e) => handleNewOrganizationNameChange(org.id, e.target.value)}
                  placeholder="Enter organization name"
                  className="h-10 bg-transparent text-white focus:border-white"
                />
              </div>

              {/* Organization Logo */}
              <div>
                <label className="mb-3 block text-sm font-medium text-white">Organization logo</label>
                <div className="flex items-start gap-4">
                  {/* Logo Display */}
                  <div className="flex h-[80px] w-[80px] items-center justify-center rounded-md border-[1px] border-dashed border-white bg-transparent">
                    {getLogoUrl(org.logoUrl) ? (
                      <Image
                        src={getLogoUrl(org.logoUrl)!}
                        alt="Organization logo"
                        width={48}
                        height={48}
                        className="rounded-md object-cover"
                      />
                    ) : (
                      <ImageIcon className="h-8 w-8" />
                    )}
                  </div>

                  {/* Logo Controls */}
                  <div className="flex-1">
                    <p className="text-text-secondary mb-2 text-sm">
                      Recommend a square asset, <br /> at least 48x48 px
                    </p>
                    <div className="flex gap-2">
                      <input
                        type="file"
                        id={`new-logo-upload-${org.id}`}
                        accept="image/*"
                        onChange={(e) => handleNewLogoUpload(org.id, e)}
                        className="hidden"
                      />
                      <Button
                        onClick={() => handleNewReplaceLogo(org.id)}
                        variant="outline"
                        className="hover:text-text-dark h-10 border-white bg-transparent text-white hover:bg-white">
                        Replace
                      </Button>
                      {org.logoUrl && (
                        <Button
                          onClick={() => handleNewDeleteLogo(org.id)}
                          variant="outline"
                          className="h-10 border-red-500 bg-transparent text-red-400 hover:bg-red-500 hover:text-white">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                      <Button
                        onClick={() => handleRemoveNewOrganization(org.id)}
                        variant="outline"
                        className="h-10 border-red-500 bg-transparent text-red-400 hover:bg-red-500 hover:text-white">
                        Remove
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}

          {/* Add Organization Button */}
          <Button
            onClick={handleAddOrganization}
            variant="outline"
            className="hover:text-text-dark h-10 w-full border-white bg-transparent text-white hover:bg-white">
            <Plus className="h-4 w-4" />
            Add organization
          </Button>

          {/* Separator */}
          <ModalBottomSeparator />

          {/* Action Buttons */}
          <div className="flex w-full items-center justify-end gap-2">
            <Button
              variant="ghost"
              onClick={handleDismiss}
              className="hover:bg-surface-hover h-10 text-white hover:text-white">
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              disabled={isLoading}
              className="text-text-dark hover:text-text-dark h-10 bg-white hover:bg-white">
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                'Save'
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
