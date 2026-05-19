'use client'
import { TeamTable } from '@/components/team/team-table'
import UpgradeAlert from '@/components/common/upgrade-alert'

export default function TeamPage() {
  return (
    <section className="space-y-6 px-6">
      {/* Informational Banner */}
      <UpgradeAlert />

      {/* Team Table - Now uses global context */}
      <TeamTable />
    </section>
  )
}
