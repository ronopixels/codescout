'use client'

import Link from 'next/link'
import { NavigationItem } from '@/hooks/dashboard/use-dashboard-navigation'

interface NavigationItemProps {
  item: NavigationItem
  isActive: boolean
  getNavigationItemClasses: (isActive: boolean) => string
  getIconClasses: (isActive: boolean) => string
}

export const NavigationItemComponent = ({
  item,
  isActive,
  getNavigationItemClasses,
  getIconClasses,
}: NavigationItemProps) => {
  return (
    <Link key={item.name} href={item.href} className={getNavigationItemClasses(isActive)}>
      <item.icon className={getIconClasses(isActive)} />
      <span>{item.name}</span>
    </Link>
  )
}
