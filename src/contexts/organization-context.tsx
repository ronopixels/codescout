'use client'

import { useSession } from 'next-auth/react'
import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react'

interface Organization {
  id: string
  name: string
  role: string
  slug: string
  logoUrl?: string
  subscriptionPlan?: string
  isActive?: boolean
}

interface TeamMember {
  id: string
  name: string
  email: string
  role: 'owner' | 'admin' | 'member' | 'viewer'
  status: 'active' | 'invited' | 'suspended' | 'pending'
  invitePending: boolean
  joinedAt?: string
  invitedBy?: string
  inviteToken?: string
  inviteExpiresAt?: string
  lastActiveAt?: string
  createdAt: string
  updatedAt: string
}

interface OrganizationContextType {
  // Organization state
  organizations: Organization[]
  currentOrganization: Organization | null
  isLoadingOrganizations: boolean
  organizationError: string | null

  // Team members state
  teamMembers: TeamMember[]
  isLoadingTeamMembers: boolean
  teamMembersError: string | null

  // Actions
  switchOrganization: (organizationId: string) => Promise<{ success: boolean; error?: string }>
  refreshOrganizations: () => Promise<void>
  refreshTeamMembers: () => Promise<void>
  addTeamMember: (member: TeamMember) => void
  updateTeamMember: (id: string, member: TeamMember) => void
  removeTeamMember: (id: string) => void
}

const OrganizationContext = createContext<OrganizationContextType | undefined>(undefined)

interface OrganizationProviderProps {
  children: ReactNode
}

export function OrganizationProvider({ children }: OrganizationProviderProps) {
  const { data: session, status } = useSession()

  // Organization state
  const [organizations, setOrganizations] = useState<Organization[]>([])
  const [currentOrganization, setCurrentOrganization] = useState<Organization | null>(null)
  const [isLoadingOrganizations, setIsLoadingOrganizations] = useState(true)
  const [organizationError, setOrganizationError] = useState<string | null>(null)

  // Team members state
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([])
  const [isLoadingTeamMembers, setIsLoadingTeamMembers] = useState(false)
  const [teamMembersError, setTeamMembersError] = useState<string | null>(null)

  // Track the current organization ID to detect changes
  const [lastOrganizationId, setLastOrganizationId] = useState<string | null>(null)

  // Fetch organizations on mount and session change
  const fetchOrganizations = useCallback(async () => {
    if (status !== 'authenticated' || !session?.user?.id) {
      setOrganizations([])
      setCurrentOrganization(null)
      setIsLoadingOrganizations(false)
      return
    }

    try {
      setIsLoadingOrganizations(true)
      setOrganizationError(null)

      console.log('🏗️ Fetching organizations...')

      // First check if user has any organization
      const checkResponse = await fetch('/api/user/organization?action=check')
      if (!checkResponse.ok) {
        throw new Error('Failed to check organizations')
      }

      const checkData = await checkResponse.json()

      if (checkData.success && checkData.hasOrganization) {
        // User has an organization, fetch all organizations for this user
        const orgsResponse = await fetch('/api/user/organization')
        if (orgsResponse.ok) {
          const orgsData = await orgsResponse.json()
          if (orgsData.success) {
            setOrganizations(orgsData.organizations)

            // Check if user has a saved organization preference
            const savedOrgId = localStorage.getItem('selectedOrganizationId')
            const savedOrg = savedOrgId
              ? orgsData.organizations.find((org: Organization) => org.id === savedOrgId)
              : null

            // Use saved organization or default to first
            const selectedOrg = savedOrg || orgsData.organizations[0]
            setCurrentOrganization(selectedOrg)

            console.log('🏗️ Organizations loaded:', orgsData.organizations.length)
            console.log('🏗️ Current organization set:', selectedOrg?.name)
          }
        }
      } else {
        // User doesn't have any organizations yet
        setOrganizations([])
        setCurrentOrganization(null)
      }
    } catch (err) {
      console.error('Error fetching organizations:', err)
      setOrganizationError(err instanceof Error ? err.message : 'Failed to load organizations')
      setOrganizations([])
      setCurrentOrganization(null)
    } finally {
      setIsLoadingOrganizations(false)
    }
  }, [session?.user?.id, status])

  // Fetch team members for current organization
  const fetchTeamMembers = useCallback(
    async (organizationId?: string) => {
      const orgId = organizationId || currentOrganization?.id

      if (!session || !orgId) {
        setTeamMembers([])
        return
      }

      // Prevent multiple simultaneous requests
      if (isLoadingTeamMembers) {
        console.log('🔄 Team members already loading, skipping request')
        return
      }

      setIsLoadingTeamMembers(true)
      setTeamMembersError(null)

      try {
        console.log('🔍 Fetching team members for organization:', orgId)
        const response = await fetch(`/api/user/team-members?organizationId=${orgId}`)

        if (!response.ok) {
          const errorText = await response.text()
          console.error('fetchTeamMembers: Response error:', errorText)
          setTeamMembers([])
          return
        }

        const data = await response.json()
        console.log('📊 Received team members for org', orgId, ':', data.teamMembers?.length || 0)
        setTeamMembers(data.teamMembers || [])
      } catch (err) {
        console.error('fetchTeamMembers: Error:', err)
        setTeamMembers([])
      } finally {
        setIsLoadingTeamMembers(false)
      }
    },
    [session, currentOrganization?.id, isLoadingTeamMembers],
  )

  // Load organizations on mount
  useEffect(() => {
    fetchOrganizations()
  }, [fetchOrganizations])

  // Load team members when organization changes
  useEffect(() => {
    if (currentOrganization?.id !== lastOrganizationId) {
      console.log('🔄 Organization changed from', lastOrganizationId, 'to', currentOrganization?.id)

      // Clear previous team members immediately
      setTeamMembers([])
      setTeamMembersError(null)
      setLastOrganizationId(currentOrganization?.id || null)

      // Fetch new team members
      if (currentOrganization?.id) {
        fetchTeamMembers(currentOrganization.id)
      }
    }
  }, [currentOrganization?.id, lastOrganizationId, fetchTeamMembers])

  // Switch organization function
  const switchOrganization = useCallback(
    async (organizationId: string) => {
      try {
        console.log('🔄 switchOrganization called - organizationId:', organizationId)
        console.log('🔄 Current organization before switch:', currentOrganization?.name, currentOrganization?.id)

        const selectedOrg = organizations.find((org) => org.id === organizationId)

        if (!selectedOrg) {
          console.log('❌ Organization not found:', organizationId)
          return { success: false, error: 'Organization not found' }
        }

        console.log('✅ Switching to organization:', selectedOrg.name, selectedOrg.id)

        // Store in localStorage for persistence
        localStorage.setItem('selectedOrganizationId', organizationId)

        // Update current organization state (this will trigger team members fetch)
        setCurrentOrganization(selectedOrg)

        return { success: true }
      } catch (err) {
        console.error('Error switching organization:', err)
        return { success: false, error: err instanceof Error ? err.message : 'Unknown error' }
      }
    },
    [organizations, currentOrganization],
  )

  // Refresh organizations
  const refreshOrganizations = useCallback(async () => {
    await fetchOrganizations()
  }, [fetchOrganizations])

  // Refresh team members
  const refreshTeamMembers = useCallback(async () => {
    if (currentOrganization?.id) {
      await fetchTeamMembers(currentOrganization.id)
    }
  }, [currentOrganization?.id, fetchTeamMembers])

  // Team member management functions
  const addTeamMember = useCallback((member: TeamMember) => {
    setTeamMembers((prev) => [member, ...prev])
  }, [])

  const updateTeamMember = useCallback((id: string, updatedMember: TeamMember) => {
    setTeamMembers((prev) => prev.map((member) => (member.id === id ? updatedMember : member)))
  }, [])

  const removeTeamMember = useCallback((id: string) => {
    setTeamMembers((prev) => prev.filter((member) => member.id !== id))
  }, [])

  const contextValue: OrganizationContextType = {
    // Organization state
    organizations,
    currentOrganization,
    isLoadingOrganizations,
    organizationError,

    // Team members state
    teamMembers,
    isLoadingTeamMembers,
    teamMembersError,

    // Actions
    switchOrganization,
    refreshOrganizations,
    refreshTeamMembers,
    addTeamMember,
    updateTeamMember,
    removeTeamMember,
  }

  return <OrganizationContext.Provider value={contextValue}>{children}</OrganizationContext.Provider>
}

// Custom hook to use the organization context
export function useOrganizationContext() {
  const context = useContext(OrganizationContext)
  if (context === undefined) {
    throw new Error('useOrganizationContext must be used within an OrganizationProvider')
  }
  return context
}
