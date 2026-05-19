import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { getAvatarColor, getInitials, isValidImageUrl } from '@/lib/avatar'
import { cn } from '@/lib/utils'

interface UserAvatarProps {
  name?: string | null
  email?: string | null
  image?: string | null
  className?: string
}

export function UserAvatar({ name, email, image, className }: UserAvatarProps) {
  // If no data provided, show loading state
  if (!name && !email && !image) {
    return (
      <Avatar className={cn('shadow-sm', className)}>
        <AvatarFallback className="bg-border-accent/20 animate-pulse" />
      </Avatar>
    )
  }

  const initials = getInitials(name, email)
  const identifier = email || name || 'user'
  const colorClass = getAvatarColor(identifier)
  const validImage = isValidImageUrl(image)

  // Extract size classes if provided
  const sizeMatch = className?.match(/h-(\d+)/)?.[1]
  const textSize = sizeMatch && parseInt(sizeMatch) <= 8 ? 'text-[10px]' : 'text-xs'

  return (
    <Avatar className={cn('shadow-sm', className)}>
      {validImage && (
        <AvatarImage
          src={image!}
          alt={name || 'User avatar'}
          onError={(e) => {
            // Hide the image if it fails to load
            e.currentTarget.style.display = 'none'
          }}
        />
      )}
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
