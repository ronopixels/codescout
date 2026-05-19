'use client'
import { useState, useEffect } from 'react'
import UpgradeAlert from '@/components/common/upgrade-alert'
import { OverviewSection, RecentSecurityChecks } from '@/components/dashboard'

export default function DashboardPage() {
  const [securityChecks, setSecurityChecks] = useState([])
  const [isLoadingChecks, setIsLoadingChecks] = useState(true)

  useEffect(() => {
    // Fetch security checks from API
    const fetchSecurityChecks = async () => {
      try {
        const response = await fetch('/api/security-checks')
        if (response.ok) {
          const data = await response.json()
          setSecurityChecks(data.checks || [])
        }
      } catch (error) {
        console.error('Error fetching security checks:', error)
      } finally {
        setIsLoadingChecks(false)
      }
    }

    fetchSecurityChecks()
  }, [])

  return (
    <section className="space-y-6 px-6">
      {/* Informational Banner */}
      <UpgradeAlert />

      {/* Overview Section */}
      <OverviewSection />

      {/* Recent Security Checks Table */}
      <RecentSecurityChecks data={securityChecks} isLoading={isLoadingChecks} />
    </section>
  )
}
