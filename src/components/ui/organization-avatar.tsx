import { cn } from '@/lib/utils'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'

interface OrganizationAvatarProps {
  name: string
  slug: string
  logo?: string | null
  className?: string
}

// Function to get organization color based on slug
const getOrganizationColor = (slug: string): string => {
  const colors = [
    'bg-blue-500',
    'bg-green-500',
    'bg-yellow-500',
    'bg-purple-500',
    'bg-pink-500',
    'bg-indigo-500',
    'bg-red-500',
    'bg-teal-500',
  ]

  const hash = slug.split('').reduce((acc, char) => {
    return char.charCodeAt(0) + ((acc << 5) - acc)
  }, 0)

  return colors[Math.abs(hash) % colors.length]
}

// Function to get organization logo path
const getOrganizationLogo = (slug: string): string => {
  // Map organization slugs to logo files
  const logoMap: Record<string, string> = {
    'kale-health': '/images/organization/organizarion-1.svg',
    'kale-legal': '/images/organization/organization-2.svg',
    'kale-research': '/images/organization/organization-3.svg',
  }

  return logoMap[slug] || '/images/organization/organizarion-1.svg'
}

// Function to get initials from organization name
const getInitials = (name: string): string => {
  return name
    .split(' ')
    .map((word) => word.charAt(0))
    .join('')
    .toUpperCase()
    .slice(0, 2)
}

export function OrganizationAvatar({ name, slug, logo, className }: OrganizationAvatarProps) {
  const logoPath = logo || getOrganizationLogo(slug)
  const initials = getInitials(name)
  const colorClass = getOrganizationColor(slug)

  // Extract size classes if provided
  const sizeMatch = className?.match(/h-(\d+)/)?.[1]
  const textSize = sizeMatch && parseInt(sizeMatch) <= 8 ? 'text-[10px]' : 'text-xs'

  return (
    <Avatar className={cn('shadow-sm', className)}>
      <AvatarImage
        src={logoPath}
        alt={`${name} logo`}
        onError={(e) => {
          // Hide the image if it fails to load
          e.currentTarget.style.display = 'none'
        }}
      />
      <AvatarFallback
        className={cn(
          'font-semibold text-white',
          textSize,
          'ring-1 ring-black/10 ring-inset',
          'shadow-inner',
          colorClass,
        )}>
        {initials}
      </AvatarFallback>
    </Avatar>
  )
}
