/**
 * Generate a consistent color based on a string (email or name)
 */
export function getAvatarColor(identifier: string): string {
  const colors = [
    'bg-gradient-to-br from-blue-400 to-blue-600',
    'bg-gradient-to-br from-emerald-400 to-emerald-600',
    'bg-gradient-to-br from-amber-400 to-amber-600',
    'bg-gradient-to-br from-purple-400 to-purple-600',
    'bg-gradient-to-br from-pink-400 to-pink-600',
    'bg-gradient-to-br from-indigo-400 to-indigo-600',
    'bg-gradient-to-br from-rose-400 to-rose-600',
    'bg-gradient-to-br from-orange-400 to-orange-600',
    'bg-gradient-to-br from-teal-400 to-teal-600',
    'bg-gradient-to-br from-cyan-400 to-cyan-600',
  ]

  // Generate a hash from the identifier
  let hash = 0
  for (let i = 0; i < identifier.length; i++) {
    hash = identifier.charCodeAt(i) + ((hash << 5) - hash)
  }

  // Use the hash to select a color
  const index = Math.abs(hash) % colors.length
  return colors[index]
}

/**
 * Get initials from name or email
 */
export function getInitials(name?: string | null, email?: string | null): string {
  if (name && name.trim()) {
    const cleanName = name.trim()
    const parts = cleanName.split(/\s+/).filter(Boolean)
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
    }
    return cleanName.slice(0, 2).toUpperCase()
  }

  if (email && email.includes('@')) {
    const username = email.split('@')[0]
    // Handle dots in email username (e.g., first.last@email.com)
    if (username.includes('.')) {
      const parts = username.split('.').filter(Boolean)
      if (parts.length >= 2) {
        return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
      }
    }
    // Handle underscores and hyphens
    const cleanUsername = username.replace(/[._-]/g, ' ')
    const parts = cleanUsername.split(/\s+/).filter(Boolean)
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
    }
    return username.slice(0, 2).toUpperCase()
  }

  return 'US'
}

/**
 * Check if the image URL is valid and not "undefined"
 */
export function isValidImageUrl(url?: string | null): boolean {
  if (!url || url === 'undefined' || url === 'null') {
    return false
  }

  try {
    new URL(url)
    return true
  } catch {
    return false
  }
}
