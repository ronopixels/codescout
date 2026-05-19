'use client'

import { cn } from '@/lib/utils'
import { usePathname } from 'next/navigation'
import { LayoutDashboard, History, Users, Settings, Plug, FileText, CreditCard, Gavel, ShieldUser } from 'lucide-react'

export interface NavigationItem {
  name: string
  href: string
  icon: React.ComponentType<{ className?: string }>
}

const navigation: NavigationItem[] = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { name: 'History', href: '/dashboard/history', icon: History },
  { name: 'Team', href: '/dashboard/team', icon: Users },
  { name: 'Rules', href: '/dashboard/rules', icon: Gavel },
]

const secondaryNavigation: NavigationItem[] = [
  { name: 'Settings', href: '/dashboard/settings', icon: Settings },
  { name: 'Integrations', href: '/dashboard/integrations', icon: Plug },
  { name: 'Usage', href: '/dashboard/usage', icon: FileText },
  { name: 'Billing', href: '/dashboard/billing', icon: CreditCard },
]

const thirdNavigation: NavigationItem[] = [{ name: 'Admin', href: '/dashboard/admin', icon: ShieldUser }]

export const useDashboardNavigation = () => {
  const pathname = usePathname()

  const getNavigationItemClasses = (isActive: boolean) => {
    return cn(
      'flex items-center space-x-3 text-sm font-medium transition-colors rounded-md px-3 py-2',
      isActive && 'bg-surface-secondary/85 text-text-primary',
      !isActive && 'hover:bg-surface-secondary/85 text-text-accent/60 hover:text-text-primary',
    )
  }

  const getIconClasses = (isActive: boolean) => {
    return cn('h-5 w-5 transition-all')
  }

  const isActiveRoute = (href: string) => pathname === href

  return {
    navigation,
    secondaryNavigation,
    thirdNavigation,
    getNavigationItemClasses,
    getIconClasses,
    isActiveRoute,
    pathname,
  }
}
