'use client'
import Image from 'next/image'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ChevronsRight, Image as ImageIcon, Trash2, Loader2 } from 'lucide-react'

const ReadyToGoPage2 = () => {
  const router = useRouter()
  const [organizationName, setOrganizationName] = useState('')
  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [logoUrl, setLogoUrl] = useState<string | null>(null)

  const handleLogoUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) {
      setLogoFile(file)
    }
  }

  const handleReplaceLogo = () => {
    // Trigger the file input click
    if (typeof window !== 'undefined') {
      document.getElementById('logo-upload')?.click()
    }
  }

  const handleDeleteLogo = () => {
    setLogoFile(null)
    setLogoUrl(null)
  }

  const uploadLogo = async (file: File): Promise<string | null> => {
    try {
      // For now, we'll use a simple approach - convert to base64
      // In production, you'd want to upload to a cloud storage service
      return new Promise((resolve) => {
        const reader = new FileReader()
        reader.onload = () => {
          resolve(reader.result as string)
        }
        reader.readAsDataURL(file)
      })
    } catch (error) {
      console.error('Error uploading logo:', error)
      return null
    }
  }

  const handleGetStarted = async () => {
    if (!organizationName.trim()) return

    setIsLoading(true)
    try {
      let finalLogoUrl = logoUrl

      // Upload logo if a file was selected
      if (logoFile) {
        finalLogoUrl = await uploadLogo(logoFile)
      }

      // Create organization
      const response = await fetch('/api/user/organization', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          organizationName: organizationName.trim(),
          logoUrl: finalLogoUrl,
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to create organization')
      }

      const data = await response.json()

      if (data.success) {
        // Redirect to dashboard
        router.push('/dashboard')
      } else {
        throw new Error(data.error || 'Failed to create organization')
      }
    } catch (error) {
      console.error('Error creating organization:', error)
      alert('Failed to create organization. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <section className="bg-surface-primary relative flex min-h-screen items-center justify-center p-6">
      <div className="mx-auto max-w-[600px]">
        {/* Header */}
        <div className="mb-8">
          <h1 className="mb-2 text-center text-2xl font-normal text-white">You're almost ready to go</h1>
        </div>

        {/* Organization Setup Card */}
        <div className="bg-surface-secondary rounded-lg p-6">
          <p className="mb-6 text-sm leading-5 text-white">
            Add an organization to get started. You can add more organizations later, invite team members to each one,
            and manage which repositories belong to them.
          </p>

          {/* Organization Name Section */}
          <div className="mb-6">
            <label htmlFor="organization-name" className="mb-2 block text-sm font-medium text-white">
              Organization name
            </label>
            <Input
              id="organization-name"
              type="text"
              placeholder="Enter organization name"
              value={organizationName}
              onChange={(e) => setOrganizationName(e.target.value)}
              className="bg-surface-primary border-border-primary !h-10 text-white focus:border-white"
            />
          </div>

          {/* Organization Logo Section */}
          <div className="mb-6">
            <label className="mb-3 block text-sm font-medium text-white">Organization logo</label>
            <div className="flex items-start gap-4">
              {/* Logo Placeholder */}
              <div className="bg-transpanent flex h-[80px] w-[80px] items-center justify-center rounded-md border-[1px] border-dashed border-white">
                {logoFile ? (
                  <Image
                    src={URL.createObjectURL(logoFile)}
                    alt="Organization logo"
                    width={48}
                    height={48}
                    className="rounded-md object-cover"
                  />
                ) : (
                  <ImageIcon className="h-8 w-8" />
                )}
              </div>

              {/* Logo Upload Info */}
              <div className="flex-1">
                <p className="text-text-secondary mb-2 text-sm">
                  Recommend a square asset, <br /> at least 48x48 px
                </p>
                <div className="flex gap-2">
                  <input type="file" id="logo-upload" accept="image/*" onChange={handleLogoUpload} className="hidden" />
                  {logoFile ? (
                    <>
                      <Button
                        onClick={handleReplaceLogo}
                        variant="outline"
                        size="sm"
                        className="hover:text-text-dark border-white bg-transparent text-white hover:bg-white">
                        Replace
                      </Button>
                      <Button
                        onClick={handleDeleteLogo}
                        variant="outline"
                        size="sm"
                        className="border-red-500 bg-transparent text-red-400 hover:bg-red-500 hover:text-white">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </>
                  ) : (
                    <label
                      htmlFor="logo-upload"
                      className="hover:text-text-dark inline-flex h-[34px] cursor-pointer items-center gap-2 rounded-md border border-white bg-transparent px-4 py-2 text-white transition-colors hover:bg-white">
                      Upload
                    </label>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Action Button */}
          <div className="mt-6 flex justify-end">
            <Button
              onClick={handleGetStarted}
              disabled={!organizationName.trim() || isLoading}
              className="text-text-dark hover:bg-text-muted bg-white px-8 py-6 text-base font-medium disabled:opacity-50">
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Creating...
                </>
              ) : (
                <>
                  Get Started <ChevronsRight />
                </>
              )}
            </Button>
          </div>
        </div>
      </div>

      {/* CodeScout Logo at bottom */}
      <div className="absolute bottom-10">
        <Image src="/images/logo/codescout.svg" alt="CodeScout" width={108} height={18} />
      </div>
    </section>
  )
}

export default ReadyToGoPage2
