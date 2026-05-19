'use client'

import { useAuth } from '../auth'
import { useRouter } from 'next/navigation'
import { useEffect, useState, useRef } from 'react'

export const useDashboardAuth = () => {
  const { logout, session, status } = useAuth()
  const router = useRouter()
  const [isSettingUpOrg, setIsSettingUpOrg] = useState(false)
  const [isValidatingSession, setIsValidatingSession] = useState(false)
  const hasSetupOrg = useRef(false)
  const hasValidatedSession = useRef(false)

  useEffect(() => {
    // Redirect to login if not authenticated, but only after a delay to allow session establishment
    if (status === 'unauthenticated') {
      // Reset organization setup flag when user becomes unauthenticated
      hasSetupOrg.current = false
      hasValidatedSession.current = false
      setIsSettingUpOrg(false)
      setIsValidatingSession(false)

      const timeout = setTimeout(() => {
        router.push('/login')
      }, 3000) // Wait 3 seconds for JWT session establishment

      return () => clearTimeout(timeout)
    }
  }, [status, router])

  useEffect(() => {
    // Validate session against database when authenticated (only once)
    const validateSession = async () => {
      if (status === 'authenticated' && session?.user?.id && !hasValidatedSession.current) {
        try {
          hasValidatedSession.current = true
          setIsValidatingSession(true)
          console.log('🔍 Validating session for user:', session.user.email)

          const response = await fetch('/api/auth/validate-session', {
            method: 'POST',
            signal: AbortSignal.timeout(10000), // 10 second timeout
          })

          if (!response.ok) {
            console.log('❌ Session validation failed, redirecting to login')
            // Session is invalid (user doesn't exist in database), redirect to login
            logout()
            router.push('/login')
          } else {
            console.log('✅ Session validation successful')
          }
        } catch (error) {
          console.error('❌ Session validation error:', error)
          // On error, redirect to login for safety
          if (error instanceof Error && error.name === 'AbortError') {
            console.log('⏰ Session validation timed out, redirecting to login')
          }
          logout()
          router.push('/login')
        } finally {
          setIsValidatingSession(false)
        }
      }
    }

    validateSession()
  }, [status, session, logout, router])

  useEffect(() => {
    // Set up organization when user is authenticated and session is validated (only once)
    const setupOrganization = async () => {
      if (
        status === 'authenticated' &&
        session?.user?.id &&
        !hasSetupOrg.current &&
        hasValidatedSession.current &&
        !isValidatingSession
      ) {
        try {
          hasSetupOrg.current = true
          setIsSettingUpOrg(true)
          console.log('🔍 Setting up organization for user:', session.user.email)

          const response = await fetch('/api/auth/setup-organization', {
            method: 'POST',
            signal: AbortSignal.timeout(15000), // 15 second timeout
          })

          if (response.ok) {
            const data = await response.json()
            console.log('✅ Organization setup successful:', data)

            // Always clear the setup state after successful organization setup
            setIsSettingUpOrg(false)
          } else {
            console.log('⚠️ Organization setup response:', response.status)
            setIsSettingUpOrg(false)
          }
        } catch (error) {
          console.error('❌ Organization setup error:', error)
          if (error instanceof Error && error.name === 'AbortError') {
            console.log('⏰ Organization setup timed out')
          }
          setIsSettingUpOrg(false)
        }
      }
    }

    setupOrganization()
  }, [status, session, isValidatingSession])

  const handleLogout = () => {
    logout()
  }

  // Debug loading state changes
  useEffect(() => {
    console.log('🔄 Loading state changed:', {
      status,
      isSettingUpOrg,
      isValidatingSession,
      hasValidatedSession: hasValidatedSession.current,
      hasSetupOrg: hasSetupOrg.current,
    })
  }, [status, isSettingUpOrg, isValidatingSession])

  const isLoading = status === 'loading' || status === 'unauthenticated' || isSettingUpOrg || isValidatingSession
  const loadingMessage =
    status === 'loading'
      ? 'Loading...'
      : status === 'unauthenticated'
        ? 'Establishing session...'
        : isValidatingSession
          ? 'Validating your session...'
          : isSettingUpOrg
            ? 'Setting up your workspace...'
            : 'Loading...'

  return {
    session,
    status,
    logout: handleLogout,
    isLoading,
    loadingMessage,
  }
}
