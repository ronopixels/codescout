'use client'

import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { Button } from '@/components/ui/button'

export default function ErrorPage() {
  const searchParams = useSearchParams()
  const error = searchParams.get('error')

  const errorMessages: Record<string, string> = {
    Configuration: 'There is a problem with the server configuration.',
    AccessDenied: 'Access was denied. You may not have permission to sign in.',
    Verification: 'The verification token has expired or has already been used.',
    Default: 'An error occurred during authentication.',
  }

  const errorMessage = errorMessages[error || 'Default'] || errorMessages.Default

  return (
    <div className="bg-surface-primary flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-sm space-y-8 text-center">
        <div className="space-y-4">
          <h1 className="text-2xl font-semibold text-white">Authentication Error</h1>
          <p className="text-gray-300">{errorMessage}</p>
          {error && <p className="text-sm text-gray-500">Error code: {error}</p>}
        </div>

        <div className="space-y-4">
          <Link href="/login">
            <Button
              variant="outline"
              className="hover:bg-surface-tertiary h-[46px] w-full cursor-pointer rounded-md border-white text-white transition-colors">
              Back to Login
            </Button>
          </Link>
        </div>
      </div>
    </div>
  )
}
