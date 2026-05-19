import React from 'react'
import { cn } from '@/lib/utils'
import { Plus } from 'lucide-react'
import { Button } from '../ui/button'
import { AddTeamMemberDialog } from './add-team-member-dialog'
import { LoadingSpinner } from '@/components/common/loading-spinner'
import { useOrganizationContext } from '@/contexts/organization-context'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

interface TeamTableProps {
  className?: string
}

export function TeamTable({ className = '' }: TeamTableProps) {
  const {
    currentOrganization,
    teamMembers,
    isLoadingTeamMembers,
    teamMembersError,
    refreshTeamMembers,
    addTeamMember,
  } = useOrganizationContext()

  console.log('🏢 TeamTable render - currentOrganization:', currentOrganization?.name, currentOrganization?.id)
  console.log('👥 TeamTable teamMembers count:', teamMembers.length, 'loading:', isLoadingTeamMembers)

  const handleInvite = async (emails: string[]) => {
    // Refresh the team members list after invitations are sent
    await refreshTeamMembers()
  }

  if (isLoadingTeamMembers) {
    return (
      <section className={cn('bg-surface-secondary rounded-lg p-6', className)}>
        <div className="flex items-center justify-center py-8">
          <LoadingSpinner />
        </div>
      </section>
    )
  }

  if (teamMembersError) {
    return (
      <section className={cn('bg-surface-secondary rounded-lg p-6', className)}>
        <div className="py-8 text-center">
          <p className="text-red-400">Error loading team members: {teamMembersError}</p>
          <p className="text-text-secondary mt-2 text-sm">
            Please try refreshing the page or contact support if the issue persists.
          </p>
        </div>
      </section>
    )
  }

  return (
    <section className={cn('bg-surface-secondary rounded-lg p-6', className)}>
      <div className="flex flex-col items-start gap-y-6">
        <div className="flex w-full items-center justify-between">
          <h2 className="text-base font-semibold text-white">Team Members</h2>

          <AddTeamMemberDialog
            onInvite={handleInvite}
            trigger={
              <Button className="text-text-dark hover:bg-text-muted bg-white">
                <Plus className="h-4 w-4" />
                Add team member
              </Button>
            }
          />
        </div>

        {/* Table */}
        <div className="w-full">
          <Table className="border-border-primary [border-collapse:separate] [border-spacing:0] rounded-lg border">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="border-border-primary text-text-secondary w-[45%] rounded-tl-md border-b px-4 py-5 text-sm font-semibold">
                  Members
                </TableHead>
                <TableHead className="border-border-primary text-text-secondary border-b px-4 py-5 text-sm font-semibold">
                  Email
                </TableHead>
                <TableHead className="border-border-primary text-text-secondary border-b px-4 py-5 text-sm font-semibold">
                  Joined
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {teamMembers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={3} className="border-none px-4 py-8 text-center text-sm text-white">
                    No team members found. Add your first team member to get started.
                  </TableCell>
                </TableRow>
              ) : (
                teamMembers.map((member, idx) => {
                  const isLast = idx === teamMembers.length - 1
                  return (
                    <TableRow key={member.id}>
                      <TableCell
                        className={cn(
                          'px-4 py-5 text-sm font-normal text-white',
                          isLast ? 'border-none' : 'border-border-primary border-b',
                        )}>
                        {member.name}{' '}
                        {member.invitePending && (
                          <span className="bg-surface-active text-text-secondary ml-2 rounded-sm px-1 py-1 text-xs leading-[18px] font-medium">
                            Invite pending
                          </span>
                        )}
                      </TableCell>
                      <TableCell
                        className={cn(
                          'px-4 py-5 text-sm font-normal text-white',
                          isLast ? 'border-none' : 'border-border-primary border-b',
                        )}>
                        {member.email}
                      </TableCell>
                      <TableCell
                        className={cn(
                          'px-4 py-5 text-sm font-normal text-white',
                          isLast ? 'border-none' : 'border-border-primary border-b',
                        )}>
                        {member.joinedAt ? new Date(member.joinedAt).toLocaleDateString() : 'Not joined yet'}
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </section>
  )
}
