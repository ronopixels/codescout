'use client'
import UpgradeAlert from '@/components/common/upgrade-alert'
import { UsageTable } from '@/components/usage/usage-table'

export default function UsagePage() {
  return (
    <section className="space-y-6 px-6">
      {/* Informational Banner */}
      <UpgradeAlert />

      {/* Usage Table */}
      <UsageTable />
    </section>
  )
}
