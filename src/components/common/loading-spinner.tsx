import { cn } from '@/lib/utils'

interface LoadingSpinnerProps {
  // Size options
  size?: 'sm' | 'md' | 'lg' | 'xl'

  // Custom size (overrides size prop)
  width?: number
  height?: number

  // Colors
  borderColor?: string
  borderTopColor?: string

  // Text
  text?: string
  textClassName?: string

  // Container
  className?: string
  containerClassName?: string

  // Variants
  variant?: 'default' | 'centered' | 'inline' | 'auth'
}

export function LoadingSpinner({
  size = 'md',
  width,
  height,
  borderColor,
  borderTopColor,
  text,
  textClassName,
  className,
  containerClassName,
  variant = 'default',
}: LoadingSpinnerProps) {
  // Size mapping
  const sizeMap = {
    sm: { width: 16, height: 16 },
    md: { width: 32, height: 32 },
    lg: { width: 48, height: 48 },
    xl: { width: 64, height: 64 },
  }

  const spinnerSize = sizeMap[size]
  const spinnerWidth = width || spinnerSize.width
  const spinnerHeight = height || spinnerSize.height

  // Auth variant uses different styling - matches callback component exactly
  if (variant === 'auth') {
    const authSpinner = <div className="inline-block h-8 w-8 animate-spin rounded-full border-b-2 border-white"></div>

    const authContent = (
      <div className="text-center">
        {authSpinner}
        {text && <p className="mt-4 text-white">{text}</p>}
      </div>
    )

    return <div className="bg-surface-primary flex min-h-screen items-center justify-center">{authContent}</div>
  }

  const spinner = (
    <div
      className={cn('inline-block animate-spin rounded-full border-b-2', className)}
      style={{
        width: `${spinnerWidth}px`,
        height: `${spinnerHeight}px`,
        ...(borderColor && { borderColor }),
      }}
    />
  )

  const content = (
    <div className={cn('flex flex-col items-center gap-4', containerClassName)}>
      {spinner}
      {text && <p className={cn('text-sm text-white', textClassName)}>{text}</p>}
    </div>
  )

  if (variant === 'centered') {
    return <div className="flex items-center justify-center py-12">{content}</div>
  }

  if (variant === 'inline') {
    return content
  }

  return content
}

// Convenience components for common use cases
export function CenteredLoadingSpinner({ text = 'Loading...', ...props }: Omit<LoadingSpinnerProps, 'variant'>) {
  return <LoadingSpinner variant="centered" text={text} {...props} />
}

export function InlineLoadingSpinner({ text, ...props }: Omit<LoadingSpinnerProps, 'variant'>) {
  return <LoadingSpinner variant="inline" text={text} {...props} />
}

export function AuthLoadingSpinner({ text = 'Loading...', ...props }: Omit<LoadingSpinnerProps, 'variant'>) {
  return <LoadingSpinner variant="auth" text={text} {...props} />
}

// Default export for backward compatibility
export default LoadingSpinner
