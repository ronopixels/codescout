'use client'

import { Separator } from '@/components/ui/separator'
import { NavigationItemComponent } from './navigation-item'
import { NavigationItem } from '@/hooks/dashboard/use-dashboard-navigation'

interface NavigationSectionProps {
  items: NavigationItem[]
  getNavigationItemClasses: (isActive: boolean) => string
  getIconClasses: (isActive: boolean) => string
  isActiveRoute: (href: string) => boolean
  showSeparator?: boolean
}

export const NavigationSection = ({
  items,
  getNavigationItemClasses,
  getIconClasses,
  isActiveRoute,
  showSeparator = true,
}: NavigationSectionProps) => {
  return (
    <>
      <div className="space-y-1.5">
        {items.map((item) => {
          const isActive = isActiveRoute(item.href)
          return (
            <NavigationItemComponent
              key={item.name}
              item={item}
              isActive={isActive}
              getNavigationItemClasses={getNavigationItemClasses}
              getIconClasses={getIconClasses}
            />
          )
        })}
      </div>
      {showSeparator && <Separator className="bg-border-accent/20 my-4" />}
    </>
  )
}
