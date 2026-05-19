import { KeyMetrics } from '@/components/admin/key-metrics'
import { CompanyBreakdown } from '@/components/admin/company-breakdown'

export default function AdminPage() {
  return (
    <section className="space-y-6 px-6">
      <KeyMetrics />
      <CompanyBreakdown />
    </section>
  )
}
