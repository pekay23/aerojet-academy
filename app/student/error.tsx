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
      section="student portal"
      home="/student"
      reset={reset}
      digest={error.digest}
    />
  )
}
