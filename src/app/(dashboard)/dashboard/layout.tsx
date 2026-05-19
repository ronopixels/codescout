'use client'
import { Separator } from '@/components/ui/separator'
import { BillingProvider } from '@/contexts/billing-context'
import { OrganizationProvider } from '@/contexts/organization-context'
import { GitHubProvider } from '@/contexts/github-context'
import { NavigationSection, TopNavbar, OrganizationSelector } from '@/components/dashboard'
import { useDashboardAuth, useDashboardNavigation, useUserProfile, useOnboarding } from '@/hooks'

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  // Custom hooks
  const { session, logout, isLoading, loadingMessage } = useDashboardAuth()
  const { navigation, secondaryNavigation, thirdNavigation, getNavigationItemClasses, getIconClasses, isActiveRoute } =
    useDashboardNavigation()
  const { needsOnboarding, isChecking } = useOnboarding()
  const { displayName, displayEmail, userAvatarProps } = useUserProfile(session?.user)

  // Debug loading state in layout
  console.log('🏗️ Dashboard Layout - Loading state:', { isLoading, loadingMessage, hasSession: !!session })

  // Show loading state while checking authentication or onboarding
  if (isLoading || isChecking) {
    return (
      <div
        key={`loading-${isLoading}-${loadingMessage}-${isChecking}`}
        className="bg-surface-primary flex h-screen items-center justify-center">
        <div className="text-text-primary animate-pulse">
          {isLoading ? loadingMessage : 'Checking onboarding status...'}
        </div>
      </div>
    )
  }

  return (
    <OrganizationProvider>
      <BillingProvider>
        <GitHubProvider>
          <div className="bg-surface-primary">
            {/* Top Navbar */}
            <TopNavbar
              displayName={displayName}
              displayEmail={displayEmail}
              userAvatarProps={userAvatarProps}
              onLogout={logout}
            />

            <div className="bg-surface-primary flex justify-center py-12">
              {/* Sidebar */}
              <div className="border-border-accent/20 bg-surface-primary sticky top-0 flex h-screen w-64 flex-col transition-all duration-300">
                {/* Organization Selector */}
                <OrganizationSelector />

                {/* Navigation */}
                <nav className="flex flex-1 flex-col px-4 py-0">
                  {/* Separator */}
                  <Separator className="bg-border-accent/20 my-4" />

                  <div className="flex-1 space-y-2">
                    {/* Primary Navigation */}
                    <NavigationSection
                      items={navigation}
                      getNavigationItemClasses={getNavigationItemClasses}
                      getIconClasses={getIconClasses}
                      isActiveRoute={isActiveRoute}
                    />

                    {/* Secondary Navigation */}
                    <NavigationSection
                      items={secondaryNavigation}
                      getNavigationItemClasses={getNavigationItemClasses}
                      getIconClasses={getIconClasses}
                      isActiveRoute={isActiveRoute}
                    />

                    {/* Third Navigation */}
                    <NavigationSection
                      items={thirdNavigation}
                      getNavigationItemClasses={getNavigationItemClasses}
                      getIconClasses={getIconClasses}
                      isActiveRoute={isActiveRoute}
                      showSeparator={false}
                    />
                  </div>
                </nav>
              </div>

              {/* Main Content */}
              <div className="flex max-w-[1100px] flex-1 flex-col">
                {/* Page Content */}
                <main className="bg-surface-primary flex-1 px-8">{children}</main>
              </div>
            </div>
          </div>
        </GitHubProvider>
      </BillingProvider>
    </OrganizationProvider>
  )
}
