'use client'
import Image from 'next/image'
import { useState } from 'react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { useAuthErrors, useOAuthLogin, useMagicLink } from '@/hooks'

export default function LoginPage() {
  const [email, setEmail] = useState('')

  // Custom hooks
  useAuthErrors() // Handles authentication errors automatically
  const { handleGoogleLogin, handleGitHubLogin } = useOAuthLogin()
  const { sendMagicLink, isLoading } = useMagicLink()

  const handleMagicLink = async () => {
    const success = await sendMagicLink(email)
    if (success) {
      setEmail('') // Clear email on success
    }
  }

  return (
    <div className="bg-surface-primary flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-sm space-y-8 text-center">
        {/* Logo and Title */}
        <div className="space-y-8">
          <div className="flex justify-center">
            <Image src="/images/logo/codescout.svg" alt="CodeScout" width={247} height={40} priority />
          </div>

          <div className="space-y-4 text-gray-300">
            <p className="text-base leading-[24px] font-normal text-white">
              CodeScout is an AI-powered GitHub companion
              <br />
              that scans PRs for vulnerabilities and automatically suggests solutions.
            </p>
          </div>
        </div>

        {/* Login Buttons */}
        <div className="space-y-4">
          {/* Google Login Button */}
          <Button
            variant="outline"
            className="hover:bg-surface-tertiary h-[46px] w-full cursor-pointer rounded-md border-white text-white transition-colors"
            onClick={handleGoogleLogin}>
            <Image src="/images/social/google.svg" alt="Google" width={20} height={20} className="mr-3" />
            Log in with Google
          </Button>

          {/* GitHub Login Button */}
          <Button
            variant="outline"
            className="hover:bg-surface-tertiary h-[46px] w-full cursor-pointer rounded-md border-white text-white transition-colors"
            onClick={handleGitHubLogin}>
            <Image src="/images/social/github.png" alt="GitHub" width={20} height={20} className="mr-3" />
            Log in with GitHub
          </Button>

          {/* Or Separator */}
          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <span className="border-border-primary w-full border-t" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-surface-primary px-2 text-white">Or</span>
            </div>
          </div>

          {/* Email Input and Magic Link */}
          <div className="space-y-4">
            <div className="text-left">
              <label htmlFor="email" className="text-sm font-medium text-white">
                Email
              </label>
            </div>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="bg-surface-primary h-[46px] w-full rounded-md border-white text-white placeholder-gray-500 focus:border-white focus:ring-0 focus:outline-none"
              placeholder="Enter your email"
            />
            <Button
              variant="outline"
              className="hover:bg-surface-tertiary h-[46px] w-full cursor-pointer rounded-md border-white text-white transition-colors"
              onClick={handleMagicLink}
              disabled={isLoading}>
              {isLoading ? 'Sending...' : 'Send me a magic link'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
