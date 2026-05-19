import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Settings } from 'lucide-react'
import { AdvancedSettingsDialog } from './advanced-settings-dialog'

interface RepositorySpecificRulesSectionProps {
  repository: string
  rules?: string[]
  status?: 'saving' | 'saved'
  className?: string
}

const defaultRules = [
  'Block use of MD5 or SHA1 hashing',
  'Ensure all authentication routes are protected by middleware',
  'Reject hardcoded secrets or credentials',
  'Disallow SQL queries without parameterization',
  'Require JWTs to have expiration and audience claims',
]

export function RepositorySpecificRulesSection({
  repository,
  rules = defaultRules,
  status = 'saving',
  className = '',
}: RepositorySpecificRulesSectionProps) {
  const handleSaveSettings = (settings: {
    blockLabels: string
    trigger: string
    instructions: string
    commentPrefix: string
  }) => {
    console.log('Saving global advanced settings:', settings)
    // Here you would typically make an API call to save the settings
  }

  return (
    <section className={`bg-surface-secondary rounded-lg p-6 ${className}`}>
      <div className="flex flex-col items-start">
        {/* Header */}
        <div className="mb-2 flex w-full flex-col items-start">
          <h2 className="text-base font-semibold text-white">Repository-specific rules</h2>

          <p className="mt-6 text-base leading-6 font-medium text-white">{repository}</p>

          <div className="mt-4 flex w-full items-end justify-between">
            <p className="text-text-secondary text-sm">
              Add any scanning rules to specifically apply to this repository.
            </p>

            {/* Status Indicator */}
            <div className="text-text-secondary flex items-center gap-2 text-sm">
              <span>{status === 'saving' ? 'Saving...' : 'All changes saved'}</span>
            </div>
          </div>
        </div>

        {/* Rules Display Area */}
        <div className="w-full">
          <div className="border-border-primary bg-surface-tertiary rounded-lg border">
            <Textarea
              className="!bg-surface-tertiary placeholder:text-text-secondary min-h-[120px] border-none text-white focus:ring-0"
              placeholder="Add your global rules here..."
              defaultValue={rules.join('\n')}
            />
          </div>
        </div>

        {/* Advanced Settings Button */}
        <div className="mt-4 flex items-center">
          <AdvancedSettingsDialog
            onSave={handleSaveSettings}
            trigger={
              <Button
                variant="outline"
                className="hover:text-text-dark border-white bg-transparent text-white hover:bg-white">
                <Settings className="h-4 w-4" />
                Advanced settings
              </Button>
            }
            title="kale-health/web-dashboard advanced settings"
          />
        </div>
      </div>
    </section>
  )
}
