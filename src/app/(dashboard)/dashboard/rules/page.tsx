'use client'
import UpgradeAlert from '@/components/common/upgrade-alert'
import { GlobalRulesSection } from '@/components/rules/global-rules-section'
import { RepositorySpecificRulesSection } from '@/components/rules/repository-specific-rules-section'

export default function RulesPage() {
  return (
    <section className="space-y-6 px-6">
      {/* Informational Banner */}
      <UpgradeAlert />

      {/* Global Rules Section */}
      <GlobalRulesSection />

      {/* Repository-specific Rules Section */}
      <RepositorySpecificRulesSection repository="kale-health/api-server" status="saving" />
    </section>
  )
}
