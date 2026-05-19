'use client'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { ChevronsRight } from 'lucide-react'
import { Button } from '@/components/ui/button'

export default function GetStartedPage() {
  const router = useRouter()

  const handleConnectGitHub = () => {
    // For now, just redirect to ready-to-go page
    // In a full implementation, this would trigger GitHub App installation
    router.push('/ready-to-go')
  }
  return (
    <section className="bg-surface-primary relative flex min-h-screen items-center justify-center p-6">
      {/* Main Content */}
      <div className="flex max-w-[405px] flex-col items-center text-center">
        {/* GitHub Logo */}
        <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-full">
          <Image src="/images/social/github.png" alt="GitHub" width={80} height={80} />
        </div>

        {/* Heading */}
        <h1 className="text-[24px] leading-6 font-normal text-white">Connect your GitHub account</h1>

        {/* Description */}
        <p className="mt-4 mb-10 text-center text-base leading-6 font-normal text-white">
          To start scanning pull requests, CodeScout needs access to your GitHub repositories. After connecting, you'll
          be able to choose which repos to include.
        </p>

        {/* Connect Button */}
        <Button
          onClick={handleConnectGitHub}
          className="hover:bg-text-muted h-[46px] w-full max-w-[180px] rounded-md bg-white text-black">
          <span>Connect to GitHub</span>
          <ChevronsRight className="ml-2 h-4 w-4" />
        </Button>
      </div>

      {/* CodeScout Logo at bottom */}
      <div className="absolute bottom-10">
        <Image src="/images/logo/codescout.svg" alt="CodeScout" width={108} height={18} />
      </div>
    </section>
  )
}
