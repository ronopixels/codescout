'use client'

import { useState } from 'react'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'

interface SettingsTableProps {
  className?: string
}

type DataPrivacyOption = 'keep-private' | 'share-data'

export function SettingsTable({ className = '' }: SettingsTableProps) {
  const [dataPrivacy, setDataPrivacy] = useState<DataPrivacyOption>('keep-private')

  const handleDataPrivacyChange = (value: DataPrivacyOption) => {
    setDataPrivacy(value)
    console.log('Data privacy setting changed to:', value)
    // Here you would typically make an API call to save the setting
  }

  return (
    <section className={`bg-surface-secondary rounded-lg p-6 ${className}`}>
      <div className="flex flex-col items-start gap-y-6">
        <h2 className="text-base font-semibold text-white">Settings</h2>

        {/* Data Privacy Section */}
        <div className="w-full space-y-4">
          <RadioGroup value={dataPrivacy} onValueChange={handleDataPrivacyChange} className="space-y-4">
            <div className="flex items-start space-x-3">
              <RadioGroupItem value="keep-private" id="keep-private" className="mt-0.5 h-4 w-4" />
              <div className="flex flex-col space-y-1">
                <label htmlFor="keep-private" className="cursor-pointer text-sm font-medium text-white">
                  Keep data private
                </label>
                <p className="text-text-secondary text-xs">Your data will not be used to train CodeScout.</p>
              </div>
            </div>

            <div className="flex items-start space-x-3">
              <RadioGroupItem value="share-data" id="share-data" className="mt-0.5 h-4 w-4" />
              <div className="flex flex-col space-y-1">
                <label htmlFor="share-data" className="cursor-pointer text-sm font-medium text-white">
                  Share data
                </label>
                <p className="text-text-secondary text-xs">Help improve CodeScout's accuracy.</p>
              </div>
            </div>
          </RadioGroup>
        </div>
      </div>
    </section>
  )
}
