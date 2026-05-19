import UpgradeAlert from '@/components/common/upgrade-alert'
import { SettingsTable } from '@/components/settings'

export default function SettingsPage() {
  return (
    <section className="space-y-6 px-6">
      {/* Informational Banner */}
      <UpgradeAlert />

      {/* Settings Table */}
      <SettingsTable />
    </section>
  )
}
