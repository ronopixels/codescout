'use client'

import { useState } from 'react'
import { Separator } from '../ui/separator'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { X, CloudCheck } from 'lucide-react'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { ModalBottomSeparator } from '@/components/common/modal-bottom-separator'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'

interface AdvancedSettingsDialogProps {
  trigger?: React.ReactNode
  onSave?: (settings: { blockLabels: string; trigger: string; instructions: string; commentPrefix: string }) => void
  className?: string
  title?: string
}

export function AdvancedSettingsDialog({ trigger, onSave, className = '', title }: AdvancedSettingsDialogProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [blockLabels, setBlockLabels] = useState('skip-scan, do-not-review')
  const [triggerOption, setTriggerOption] = useState<'all-updates' | 'first-commit'>('all-updates')
  const [instructions, setInstructions] = useState(
    'Please ignore changes to the vendor/ and docs/ folders. Refer to SECURITY.md for approved encryption practices. Use OWASP guidelines for input validation.',
  )
  const [commentPrefix, setCommentPrefix] = useState('')

  const handleSave = () => {
    onSave?.({
      blockLabels,
      trigger: triggerOption,
      instructions,
      commentPrefix,
    })
    setIsOpen(false)
  }

  const handleCancel = () => {
    setIsOpen(false)
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent
        showCloseButton={false}
        className="border-surface-tertiary bg-surface-tertiary max-h-[90vh] overflow-y-auto p-6 text-white sm:max-w-xl">
        <DialogHeader className="mb-6 space-y-4">
          <div className="flex items-center justify-between">
            <DialogTitle className="text-lg font-semibold text-white">{title}</DialogTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleCancel}
              className="hover:bg-surface-hover h-8 w-8 p-0 text-white">
              <X className="h-8 w-8" />
            </Button>
          </div>
        </DialogHeader>

        <div className="space-y-8">
          {/* Block Labels Section */}
          <div className="space-y-2">
            <div>
              <h3 className="text-base font-semibold text-white">Block labels</h3>
              <p className="text-text-secondary mt-1 text-sm">
                Add comma separated block labels for SecureBot to ignore. If a PR has any of these labels, SecureBot
                will not comment or review, regardless of rules.
              </p>
            </div>
            <div className="space-y-2">
              <Textarea
                value={blockLabels}
                onChange={(e) => setBlockLabels(e.target.value)}
                className="border-border-primary bg-surface-tertiary placeholder:text-text-secondary min-h-[80px] text-white focus:ring-0"
                placeholder="Enter block labels separated by commas..."
              />
              <div className="text-text-secondary flex items-center justify-end gap-2 text-sm">
                <CloudCheck className="h-4 w-4" />
                <span>All changes saved</span>
              </div>
            </div>
          </div>

          <Separator className="bg-border-accent/20 mt-2 mb-6" />

          {/* Triggers Section */}
          <div className="space-y-4">
            <div>
              <h3 className="text-base font-semibold text-white">Triggers</h3>
            </div>
            <RadioGroup
              value={triggerOption}
              onValueChange={(value) => setTriggerOption(value as 'all-updates' | 'first-commit')}>
              <div className="space-y-4">
                <div className="flex items-start space-x-3">
                  <RadioGroupItem value="all-updates" id="all-updates" className="mt-0.5 h-4 w-4" />
                  <div className="flex flex-col space-y-1">
                    <label htmlFor="all-updates" className="cursor-pointer text-sm font-medium text-white">
                      All updates
                    </label>
                    <p className="text-text-secondary text-xs">Scan every time a PR updates</p>
                  </div>
                </div>

                <div className="flex items-start space-x-3">
                  <RadioGroupItem value="first-commit" id="first-commit" className="mt-0.5 h-4 w-4" />
                  <div className="flex flex-col space-y-1">
                    <label htmlFor="first-commit" className="cursor-pointer text-sm font-medium text-white">
                      First commit
                    </label>
                    <p className="text-text-secondary text-xs">Only scan when the PR is first opened</p>
                  </div>
                </div>
              </div>
            </RadioGroup>
          </div>

          <Separator className="bg-border-accent/20 mt-2 mb-6" />

          {/* Instructions Section */}
          <div className="space-y-2">
            <div>
              <h3 className="text-base font-semibold text-white">Instructions</h3>
              <p className="text-text-secondary mt-1 text-sm">
                Add custom scanning instructions, such as referencing files, directing to ignore specific folders, or
                follow security guidelines.
              </p>
            </div>
            <div className="space-y-2">
              <Textarea
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                className="border-border-primary bg-surface-tertiary placeholder:text-text-secondary min-h-[80px] text-white focus:ring-0"
                placeholder="Enter custom scanning instructions..."
              />
              <div className="text-text-secondary flex items-center justify-end gap-2 text-sm">
                <span>Saving...</span>
              </div>
            </div>
          </div>

          <Separator className="bg-border-accent/20 mt-2 mb-6" />

          {/* Comment Prefix Section */}
          <div className="space-y-2">
            <div>
              <h3 className="text-base font-semibold text-white">Comment prefix</h3>
              <p className="text-text-secondary mt-1 text-sm">
                Add a custom prefix to every SecureBot comment for compliance
              </p>
            </div>
            <div className="space-y-2">
              <Textarea
                value={commentPrefix}
                onChange={(e) => setCommentPrefix(e.target.value)}
                className="border-border-primary bg-surface-tertiary placeholder:text-text-secondary min-h-[60px] text-white focus:ring-0"
                placeholder="Enter comment prefix..."
              />
            </div>
          </div>

          {/* Separator */}
          <ModalBottomSeparator />

          {/* Action Buttons */}
          <div className="flex items-center justify-end space-x-3 pt-6">
            <Button
              onClick={handleCancel}
              variant="ghost"
              className="border-border-secondary hover:bg-surface-hover bg-transparent text-white">
              Cancel
            </Button>
            <Button onClick={handleSave} className="text-text-dark hover:bg-text-muted bg-white">
              Save
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
