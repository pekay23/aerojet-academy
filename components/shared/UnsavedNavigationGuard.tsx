'use client'

import { useEffect, useSyncExternalStore } from 'react'
import { useRouter } from 'next/navigation'
import { confirmAction } from '@/lib/ui/confirm-action'
import { hasUnsavedForms, subscribeUnsavedForms } from '@/lib/ui/unsaved-forms'

export function UnsavedNavigationGuard() {
  const router = useRouter()
  const dirty = useSyncExternalStore(subscribeUnsavedForms, hasUnsavedForms, () => false)
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (
        !hasUnsavedForms() ||
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return
      const link = (event.target as Element | null)?.closest<HTMLAnchorElement>('a[href]')
      if (
        !link ||
        link.target ||
        link.hasAttribute('download') ||
        link.dataset.unsavedManaged !== undefined
      )
        return
      const url = new URL(link.href, window.location.href)
      if (
        url.origin !== window.location.origin ||
        url.href === window.location.href ||
        (url.pathname === window.location.pathname && url.search === window.location.search)
      )
        return
      event.preventDefault()
      event.stopPropagation()
      void confirmAction('You have unsaved changes. Leave this page and discard them?').then(
        (leave) => {
          if (leave) router.push(url.pathname + url.search + url.hash)
        }
      )
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [router])
  return dirty ? (
    <div
      role="status"
      className="bg-background text-foreground pointer-events-none fixed bottom-3 left-1/2 z-40 -translate-x-1/2 rounded-full border px-4 py-2 text-sm font-semibold shadow-md"
    >
      Unsaved changes
    </div>
  ) : null
}
