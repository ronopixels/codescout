import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { CloudCheck, Settings } from 'lucide-react'
import { AdvancedSettingsDialog } from './advanced-settings-dialog'

interface GlobalRulesSectionProps {
  className?: string
}

const defaultRules = ['Do not allow hardcoded AWS keys', 'Ensure all HTTP requests use TLS']

export function GlobalRulesSection({ className = '' }: GlobalRulesSectionProps) {
  const handleSaveSettings = (settings: {
    blockLabels: string
    trigger: string
    instructions: string
    commentPrefix: strings
  }) => {
    console.log('Saving global advanced settings:', settings)
    // Here you would typically make an API call to save the settings
  }

  return (
    <section className={`rounded-lg bg-surface-secondary p-6 ${className}`}>
      <div className="flex flex-col items-start">
        {/* Header */}
        <div className="mb-2 flex w-full flex-col items-start">
          <h2 className="text-base font-semibold text-white">Global rules</h2>

          <div className="mt-6 flex items-end justify-between">
            <p className="basis-[70%] text-sm text-text-secondary">
              Add any scanning rules to apply to all repositories. For example, 'Do not allow hardcoded AWS keys.' These
              apply to all repositories unless overridden by repository-specific rules.
            </p>

            {/* Status Indicator */}
            <div className="flex items-center gap-2 text-sm text-text-secondary">
              <CloudCheck className="h-4 w-4" />
              <span>All changes saved</span>
            </div>
          </div>
        </div>

        {/* Rules Display Area */}
        <div className="w-full">
          <div className="rounded-lg border border-border-primary bg-surface-tertiary">
            <Textarea
              className="min-h-[120px] border-none !bg-surface-tertiary text-white placeholder:text-text-secondary focus:ring-0"
              placeholder="Add your global rules here..."
              defaultValue={defaultRules.join('\n')}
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
                className="border-white bg-transparent text-white hover:bg-white hover:text-text-dark">
                <Settings className="h-4 w-4" />
                Advanced settings
              </Button>
            }
            title="Global advanced settings"
          />
        </div>
      </div>
    </section>
  )
}
