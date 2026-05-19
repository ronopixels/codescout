'use client'

import { toast } from 'sonner'
import { useState } from 'react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Copy, X, Plus, SendHorizontal } from 'lucide-react'
import { ModalBottomSeparator } from '@/components/common/modal-bottom-separator'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { useOrganizationContext } from '@/contexts/organization-context'

interface AddTeamMemberDialogProps {
  trigger?: React.ReactNode
  onInvite?: (emails: string[]) => void
}

export function AddTeamMemberDialog({ trigger, onInvite }: AddTeamMemberDialogProps) {
  const { currentOrganization, addTeamMember } = useOrganizationContext()
  const [emails, setEmails] = useState<string[]>([''])
  const [isOpen, setIsOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)

  const handleAddEmail = () => {
    setEmails([...emails, ''])
  }

  const handleRemoveEmail = (index: number) => {
    if (emails.length > 1) {
      setEmails(emails.filter((_, i) => i !== index))
    }
  }

  const handleEmailChange = (index: number, value: string) => {
    const newEmails = [...emails]
    newEmails[index] = value
    setEmails(newEmails)
  }

  const handleCopyLink = async () => {
    if (!currentOrganization?.id) {
      toast.error('No organization selected')
      return
    }

    try {
      // Generate a new invitation link
      const response = await fetch('/api/user/team-members/generate-invite-link', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          organizationId: currentOrganization.id,
        }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to generate invite link')
      }

      const data = await response.json()
      const inviteLink = data.inviteLink

      // Copy to clipboard
      await navigator.clipboard.writeText(inviteLink)
      toast.success('Invite link copied to clipboard')
    } catch (error) {
      console.error('Error generating invite link:', error)
      toast.error('Failed to generate invite link')
    }
  }

  const handleInvite = async () => {
    const validEmails = emails.filter((email) => email.trim() !== '')

    if (validEmails.length === 0) {
      toast.error('Please enter at least one email address')
      return
    }

    console.log('Inviting team members:', {
      emails: validEmails,
    })

    // Check if more than 2 emails
    if (validEmails.length > 2) {
      toast.error(`Invite failed to send to [${validEmails.length}] emails`)
      return
    }

    if (!currentOrganization?.id) {
      toast.error('No organization selected')
      return
    }

    setIsLoading(true)

    try {
      // Send invitations for each email
      const results = await Promise.allSettled(
        validEmails.map(async (email) => {
          const response = await fetch('/api/user/team-members', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              name: email.split('@')[0], // Use email prefix as name
              email: email.trim(),
              role: 'member',
              organizationId: currentOrganization.id,
            }),
          })

          if (!response.ok) {
            const errorData = await response.json()
            throw new Error(errorData.error || 'Failed to invite team member')
          }

          return response.json()
        }),
      )

      // Check results
      const successful = results.filter((result) => result.status === 'fulfilled').length
      const failed = results.filter((result) => result.status === 'rejected').length

      // Check for warnings about email configuration
      const warnings = results
        .filter((result) => result.status === 'fulfilled')
        .map((result) => (result as any).value?.warning)
        .filter(Boolean)

      if (successful > 0) {
        toast.success(`Successfully invited ${successful} team member${successful > 1 ? 's' : ''}`)
        if (warnings.length > 0) {
          toast.warning('Emails not sent - RESEND_API_KEY not configured. Use invite links for manual sharing.')
        }
        if (failed > 0) {
          toast.error(`Failed to invite ${failed} team member${failed > 1 ? 's' : ''}`)
        }
      } else {
        toast.error('Failed to invite team members. Please try again.')
      }

      // Call the onInvite callback if provided
      onInvite?.(validEmails)

      // Reset form and close dialog
      setEmails([''])
      setIsOpen(false)
    } catch (error) {
      console.error('Error inviting team members:', error)
      toast.error('Failed to send invitations. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleDismiss = () => {
    setIsOpen(false)
    setEmails(['']) // Reset to default
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent
        showCloseButton={false}
        className="border-surface-tertiary bg-surface-tertiary p-6 text-white sm:max-w-lg">
        <DialogHeader className="space-y-4">
          <div className="flex items-center justify-between">
            <DialogTitle className="text-lg font-semibold text-white">Add team members</DialogTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleDismiss}
              className="hover:bg-surface-hover h-8 w-8 p-0 text-white">
              <X className="h-8 w-8" />
            </Button>
          </div>
          <p className="text-sm text-white">
            Share the invite link or enter emails below to invite team members to CodeScout.
          </p>
        </DialogHeader>

        <div className="space-y-6">
          {/* Copy Invite Link Section */}
          <Button
            onClick={handleCopyLink}
            className="text-text-dark-alt hover:bg-text-muted h-10 w-full bg-white font-medium">
            Copy invite link
            <Copy className="h-4 w-4" color="#3A474E" />
          </Button>

          {/* Separator */}
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <span className="border-border-tertiary w-full border-t" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-surface-tertiary px-4 text-white">Or</span>
            </div>
          </div>

          {/* Email Input Section */}
          <div>
            <div className="space-y-2.5">
              <label className="mb-1 block text-sm font-medium text-white">Email</label>
              {emails.map((email, index) => (
                <div key={index} className="relative flex items-center gap-x-2">
                  <Input
                    type="email"
                    value={email}
                    onChange={(e) => handleEmailChange(index, e.target.value)}
                    className="placeholder:text-text-muted h-10 border-white bg-transparent text-white focus:border-white focus:ring-0"
                    placeholder="Enter email address"
                  />
                  {emails.length >= 1 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleRemoveEmail(index)}
                      className="hover:bg-surface-hover p-0 text-white hover:text-white">
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              ))}
            </div>

            <Button
              variant="ghost"
              onClick={handleAddEmail}
              className="hover:text-text-muted mt-2.5 !p-0 text-white hover:bg-transparent">
              <Plus className="h-4 w-4" />
              Add email
            </Button>
          </div>

          <Button
            onClick={handleInvite}
            disabled={isLoading}
            className="text-text-dark-alt hover:bg-text-muted h-10 w-full bg-white font-medium">
            {isLoading ? 'Sending...' : 'Invite'}
            <SendHorizontal className="h-4 w-4" color="#3A474E" />
          </Button>

          {/* Separator */}
          <ModalBottomSeparator />

          {/* Action Buttons */}
          <div className="flex w-full items-center justify-end">
            <Button
              variant="ghost"
              onClick={handleDismiss}
              className="hover:bg-surface-hover text-white hover:text-white">
              Dismiss
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
