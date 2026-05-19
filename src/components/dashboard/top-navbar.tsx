'use client'

import Image from 'next/image'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { LogOut, Settings, User } from 'lucide-react'
import { UserAvatar } from '@/components/ui/user-avatar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

interface TopNavbarProps {
  displayName: string
  displayEmail: string
  userAvatarProps: {
    name?: string | null
    email?: string | null
    image?: string | null
  }
  onLogout: () => void
}

export const TopNavbar = ({ displayName, displayEmail, userAvatarProps, onLogout }: TopNavbarProps) => {
  const [open, setOpen] = useState(false)

  return (
    <div className="bg-surface-primary border-border-accent/20 flex h-16 items-center justify-between border-b px-8">
      {/* Left Side - Logo */}
      <div className="flex items-center">
        <Image src="/images/logo/codescout.svg" alt="CodeScout" width={120} height={19} className="h-[19px] w-auto" />
      </div>

      {/* Right Side - User Avatar Only */}
      <div className="flex items-center">
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button
              variant="ghost"
              className="hover:bg-surface-secondary/50 h-auto border-none p-2 transition-colors outline-none focus:ring-0 focus:outline-none focus-visible:ring-0 focus-visible:outline-none">
              <UserAvatar
                name={userAvatarProps.name}
                email={userAvatarProps.email}
                image={userAvatarProps.image}
                className="h-8 w-8"
              />
            </Button>
          </PopoverTrigger>

          <PopoverContent className="w-60 p-0" align="end" side="bottom" sideOffset={4}>
            <div className="p-2">
              {/* User Profile Header */}
              <div className="px-2 py-3">
                <div className="flex items-center space-x-3">
                  <UserAvatar
                    name={userAvatarProps.name}
                    email={userAvatarProps.email}
                    image={userAvatarProps.image}
                    className="h-10 w-10"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-text-primary truncate text-sm font-medium">{displayName}</p>
                    <p className="text-text-accent/60 truncate text-xs">{displayEmail}</p>
                  </div>
                </div>
              </div>

              <Separator className="bg-border-accent/20 my-2" />

              {/* Profile Actions */}
              <div className="space-y-1">
                <Button
                  variant="ghost"
                  className="hover:bg-surface-hover h-auto w-full justify-start space-x-3 border-none p-2 transition-colors outline-none focus:ring-0 focus:outline-none focus-visible:ring-0 focus-visible:outline-none"
                  onClick={() => {
                    setOpen(false)
                    window.location.href = '/dashboard/settings#profile'
                  }}>
                  <div className="bg-surface-hover flex h-8 w-8 items-center justify-center rounded-md">
                    <User className="text-text-accent/60 h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1 text-left">
                    <p className="text-text-primary text-sm font-medium">Profile Settings</p>
                  </div>
                </Button>

                <Button
                  variant="ghost"
                  className="hover:bg-surface-hover h-auto w-full justify-start space-x-3 border-none p-2 transition-colors outline-none focus:ring-0 focus:outline-none focus-visible:ring-0 focus-visible:outline-none"
                  onClick={() => {
                    setOpen(false)
                    window.location.href = '/dashboard/settings'
                  }}>
                  <div className="bg-surface-hover flex h-8 w-8 items-center justify-center rounded-md">
                    <Settings className="text-text-accent/60 h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1 text-left">
                    <p className="text-text-primary text-sm font-medium">Settings</p>
                  </div>
                </Button>
              </div>

              <Separator className="bg-border-accent/20 my-2" />

              {/* Logout */}
              <Button
                variant="ghost"
                className="h-auto w-full justify-start space-x-3 border-none p-2 text-red-400 transition-colors outline-none hover:bg-red-500/10 hover:text-red-300 focus:ring-0 focus:outline-none focus-visible:ring-0 focus-visible:outline-none"
                onClick={() => {
                  setOpen(false)
                  onLogout()
                }}>
                <div className="flex h-8 w-8 items-center justify-center rounded-md bg-red-500/20">
                  <LogOut className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1 text-left">
                  <p className="text-sm font-medium">Logout</p>
                </div>
              </Button>
            </div>
          </PopoverContent>
        </Popover>
      </div>
    </div>
  )
}
