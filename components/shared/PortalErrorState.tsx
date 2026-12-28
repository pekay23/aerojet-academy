'use client'

import Link from 'next/link'
import { useEffect, useRef } from 'react'
import { AlertCircle, RefreshCw } from 'lucide-react'

export default function PortalErrorState({
  reset,
  section,
  home,
  digest,
}: {
  reset: () => void
  section: string
  home: string
  digest?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ref.current?.focus()
  }, [])
  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="alert"
      className="bg-card mx-auto flex min-h-[45vh] max-w-lg flex-col items-center justify-center gap-3 rounded-2xl border p-5 text-center sm:p-8"
    >
      <AlertCircle className="text-destructive h-9 w-9" aria-hidden="true" />
      <h2 className="text-xl font-bold">Unable to load {section}</h2>
      <p className="text-muted-foreground text-sm">
        Please try again. If the problem continues, return to your dashboard or contact support.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={reset}
          className="bg-primary text-primary-foreground inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-semibold"
        >
          <RefreshCw className="h-4 w-4" /> Try again
        </button>
        <Link
          href={home}
          className="inline-flex min-h-11 items-center rounded-lg border px-4 text-sm font-semibold"
        >
          Dashboard
        </Link>
      </div>
      {digest && <p className="text-muted-foreground text-xs">Reference: {digest}</p>}
    </div>
  )
}
