'use client'

import PortalErrorState from '@/components/shared/PortalErrorState'

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <PortalErrorState
      section="license requirements"
      home="/staff"
      reset={reset}
      digest={error.digest}
    />
  )
}
