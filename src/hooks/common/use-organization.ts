'use client'

import { useState, useEffect } from 'react'
import { useSession } from 'next-auth/react'

interface Organization {
  id: string
  name: string
  role: string
}

interface OrganizationResponse {
  organization: Organization | null
  message?: string
}

export const useOrganization = () => {
  const { data: session, status } = useSession()
  const [organization, setOrganization] = useState<Organization | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const fetchOrganization = async () => {
      if (status !== 'authenticated' || !session?.user?.id) {
        setOrganization(null)
        return
      }

      setIsLoading(true)
      setError(null)

      try {
        const response = await fetch('/api/user/organization')

        if (!response.ok) {
          throw new Error('Failed to fetch organization data')
        }

        const data: OrganizationResponse = await response.json()
        console.log('Organization API response:', data)
        setOrganization(data.organization)
      } catch (err) {
        console.error('Error fetching organization:', err)
        setError(err instanceof Error ? err.message : 'Unknown error')
        setOrganization(null)
      } finally {
        setIsLoading(false)
      }
    }

    fetchOrganization()
  }, [session?.user?.id, status])

  return {
    organization,
    isLoading,
    error,
  }
}
