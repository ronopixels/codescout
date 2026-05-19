'use client'

import Image from 'next/image'
import { toast } from 'sonner'
import { useEffect, useState } from 'react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { useSearchParams, useRouter } from 'next/navigation'
import { LoadingSpinner } from '@/components/common/loading-spinner'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export default function TeamInvitePage() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [teamMember, setTeamMember] = useState<any>(null)
  const [needsEmail, setNeedsEmail] = useState(false)
  const [userEmail, setUserEmail] = useState('')
  const [emailError, setEmailError] = useState('')
  const [redirectCountdown, setRedirectCountdown] = useState(3)

  const token = searchParams.get('token')
  const email = searchParams.get('email')

  useEffect(() => {
    if (!token) {
      setError('Invalid invitation link. Missing token.')
      setLoading(false)
      return
    }

    handleInvite()
  }, [token, email])

  // Handle countdown when success state changes
  useEffect(() => {
    if (success) {
      let countdown = 3
      const countdownInterval = setInterval(() => {
        countdown--
        setRedirectCountdown(countdown)
        if (countdown <= 0) {
          clearInterval(countdownInterval)
          router.push('/')
        }
      }, 1000)

      return () => clearInterval(countdownInterval)
    }
  }, [success, router])

  const handleInvite = async () => {
    try {
      setLoading(true)
      setError(null)

      // Add a small delay to make it feel less instant
      await new Promise((resolve) => setTimeout(resolve, 1000))

      const response = await fetch('/api/user/team-members/accept-invite', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          token,
          email: email ? decodeURIComponent(email) : undefined,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        if (response.status === 400 && data.error === 'Email is required for this invitation') {
          setNeedsEmail(true)
          setLoading(false)
          return
        }
        throw new Error(data.error || 'Failed to accept invitation')
      }

      setTeamMember(data.teamMember)
      setSuccess(true)

      // Show success toast
      toast.success('Invitation accepted successfully! Welcome to the team!')
    } catch (err) {
      console.error('Error accepting invitation:', err)
      setError(err instanceof Error ? err.message : 'Failed to accept invitation')
    } finally {
      setLoading(false)
    }
  }

  const handleLogin = () => {
    router.push('/login')
  }

  const handleSignup = () => {
    router.push('/login')
  }

  const handleSubmitEmail = async () => {
    // Clear previous errors
    setEmailError('')
    setError(null)

    // Validate email
    if (!userEmail.trim()) {
      setEmailError('Email address is required')
      return
    }

    // Basic email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(userEmail.trim())) {
      setEmailError('Please enter a valid email address')
      return
    }

    setLoading(true)

    try {
      // Add a small delay to make it feel less instant
      await new Promise((resolve) => setTimeout(resolve, 1000))

      const response = await fetch('/api/user/team-members/accept-invite', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          token,
          email: userEmail.trim(),
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to accept invitation')
      }

      setTeamMember(data.teamMember)
      setSuccess(true)

      // Show success toast
      toast.success('Invitation accepted successfully! Welcome to the team!')
    } catch (err) {
      console.error('Error accepting invitation:', err)
      setError(err instanceof Error ? err.message : 'Failed to accept invitation')
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="bg-surface-primary flex min-h-screen items-center justify-center">
        <div className="text-center">
          <LoadingSpinner />
          <p className="text-text-secondary mt-4">Processing your invitation...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="bg-surface-primary flex min-h-screen items-center justify-center p-6">
        <Card className="bg-surface-secondary w-full max-w-md border-none p-6">
          <CardHeader className="text-center">
            <div className="mb-4 flex justify-center">
              <Image src="/images/logo/codescout.svg" alt="CodeScout" width={140} height={80} />
            </div>
            <CardTitle className="text-error text-xl">Invitation Error</CardTitle>
            <CardDescription className="text-text-secondary font-semibold">Error: {error}</CardDescription>
          </CardHeader>
          <CardContent className="mt-4 text-center">
            <Button
              variant="outline"
              className="hover:text-text-dark-alt h-[46px] w-full cursor-pointer rounded-md border-white text-white transition-colors hover:bg-white"
              onClick={() => router.push('/')}>
              Go to Homepage
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (needsEmail) {
    return (
      <div className="bg-surface-primary flex min-h-screen items-center justify-center p-6">
        <Card className="bg-surface-secondary w-full max-w-md border-none p-6">
          <CardHeader className="text-center">
            <div className="mb-4 flex justify-center">
              <Image src="/images/logo/codescout.svg" alt="CodeScout" width={140} height={80} />
            </div>
            <CardTitle className="text-text-primary text-xl">Join CodeScout Team</CardTitle>
            <CardDescription className="text-text-secondary font-semibold">
              Please enter your email address to accept this invitation
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Input
                type="email"
                placeholder="Enter your email address"
                value={userEmail}
                onChange={(e) => {
                  setUserEmail(e.target.value)
                  // Clear error when user starts typing
                  if (emailError) setEmailError('')
                }}
                className={`bg-surface-tertiary text-text-primary placeholder:text-text-tertiary focus:border-border-accent h-[46px] w-full rounded-md border px-3 py-2 focus:outline-none ${
                  emailError ? 'border-error' : 'border-white'
                }`}
              />
              {emailError && <p className="text-error text-sm">{emailError}</p>}
            </div>
            <div className="space-y-3">
              <Button
                onClick={handleSubmitEmail}
                disabled={loading}
                className="hover:text-text-dark-alt text-text-dark-alt h-[46px] w-full cursor-pointer rounded-md border-white bg-white transition-colors hover:bg-gray-100">
                {loading ? 'Accepting...' : 'Accept Invitation'}
              </Button>
              <Button
                variant="outline"
                className="hover:text-text-dark-alt h-[46px] w-full cursor-pointer rounded-md border-white text-white transition-colors hover:bg-white"
                onClick={() => router.push('/')}>
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (success) {
    return (
      <div className="bg-surface-primary flex min-h-screen items-center justify-center p-6">
        <Card className="bg-surface-secondary w-full max-w-md border-none p-6">
          <CardHeader className="text-center">
            <div className="mb-4 flex justify-center">
              <Image src="/images/logo/codescout.svg" alt="CodeScout" width={140} height={80} />
            </div>
            <CardTitle className="text-success text-xl">Invitation Accepted!</CardTitle>
            <CardDescription className="text-text-secondary font-semibold">
              Welcome to CodeScout! You've successfully joined the team.
              <br />
              <span className="text-text-primary">Redirecting to homepage in {redirectCountdown} seconds...</span>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="text-center">
              <p className="text-text-secondary text-sm">
                You've been invited as:{' '}
                <span className="text-text-primary font-semibold">{teamMember?.role || 'member'}</span>
              </p>
            </div>
            <div className="mt-8 space-y-3">
              <Button
                onClick={handleLogin}
                variant="outline"
                className="hover:text-text-dark-alt h-[46px] w-full cursor-pointer rounded-md border-white text-white transition-colors hover:bg-white">
                Sign In to Your Account
              </Button>
              <Button
                onClick={handleSignup}
                variant="outline"
                className="hover:text-text-dark-alt h-[46px] w-full cursor-pointer rounded-md border-white text-white transition-colors hover:bg-white">
                Create New Account
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return null
}
