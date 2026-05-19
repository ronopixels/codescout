'use client'

import { useTheme } from 'next-themes'
import { Toaster as Sonner, ToasterProps } from 'sonner'

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = 'system' } = useTheme()

  return (
    <Sonner
      theme={theme as ToasterProps['theme']}
      className="toaster group"
      style={
        {
          '--normal-bg': '#1E272C',
          '--normal-text': '#FFFFFF',
          '--normal-border': 'var(--border-primary)',
          '--success-bg': '#1E272C',
          '--success-text': '#FFFFFF',
          '--success-border': 'var(--success)',
          '--error-bg': '#1E272C',
          '--error-text': '#FFFFFF',
          '--error-border': 'var(--error)',
          '--warning-bg': '#1E272C',
          '--warning-text': '#FFFFFF',
          '--warning-border': '#F59E0B',
          '--info-bg': '#1E272C',
          '--info-text': '#FFFFFF',
          '--info-border': '#3B82F6',
          '--loading-bg': '#1E272C',
          '--loading-text': '#FFFFFF',
          '--loading-border': '#10C875',
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast:
            'group toast group-[.toaster]:bg-[#1E272C] group-[.toaster]:text-white group-[.toaster]:border-border-primary group-[.toaster]:shadow-lg',
          success: 'group-[.toaster]:!border-border-primary group-[.toaster]:!bg-[#1E272C] group-[.toaster]:text-white',
          error: 'group-[.toaster]:!border-border-primary group-[.toaster]:!bg-[#1E272C] group-[.toaster]:text-white',
          warning: 'group-[.toaster]:!border-border-primary group-[.toaster]:!bg-[#1E272C] group-[.toaster]:text-white',
          info: 'group-[.toaster]:!border-border-primary group-[.toaster]:bg-![#1E272C] group-[.toaster]:text-white',
          loading: 'group-[.toaster]:!border-border-primary group-[.toaster]:!bg-[#1E272C] group-[.toaster]:text-white',
          description: 'group-[.toaster]:!text-white',
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
