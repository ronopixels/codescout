import { Info } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface UpgradeAlertProps {
  title?: string
  description?: string
  buttonText?: string
  onUpgrade?: () => void
  className?: string
}

export default function UpgradeAlert({
  title = "Scans are running, but won't last forever!",
  description = 'Stay protected and upgrade to keep vulnerability checks running.',
  buttonText = 'Upgrade',
  onUpgrade,
  className = '',
}: UpgradeAlertProps) {
  return (
    <div className={`bg-surface-primary rounded-lg border border-white p-4 ${className}`}>
      <div className="flex items-start space-x-3">
        <div className="flex-shrink-0">
          <div className="flex h-5 w-5 items-center justify-center rounded-full">
            <Info className="h-5 w-5" color="#fff" />
          </div>
        </div>
        <div className="flex w-full items-center justify-between">
          <div>
            <h3 className="mb-2 text-sm font-semibold text-white">{title}</h3>
            <p className="text-sm font-normal text-white">{description}</p>
          </div>
          <Button className="text-text-dark hover:bg-text-muted bg-white font-medium" onClick={onUpgrade}>
            {buttonText}
          </Button>
        </div>
      </div>
    </div>
  )
}
