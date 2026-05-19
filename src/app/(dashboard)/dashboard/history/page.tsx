'use client'
import { HistoryChecks } from '@/components/history'
import UpgradeAlert from '@/components/common/upgrade-alert'

export default function HistoryPage() {
  return (
    <section className="space-y-6 px-6">
      {/* Informational Banner */}
      <UpgradeAlert />

      {/* History Checks Table */}
      <HistoryChecks />
    </section>
  )
}
