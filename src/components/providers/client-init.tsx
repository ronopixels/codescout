'use client'

import { useEffect } from 'react'

export default function ClientInit() {
  useEffect(() => {
    // Clean up browser extension attributes that cause hydration errors
    const body = document.body
    const extensionAttrs = ['data-new-gr-c-s-check-loaded', 'data-gr-ext-installed', 'data-grammarly-shadow-root']

    extensionAttrs.forEach((attr) => {
      if (body.hasAttribute(attr)) {
        body.removeAttribute(attr)
      }
    })
  }, [])

  return null
}
