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
    <PortalErrorState section="students" home="/instructor" reset={reset} digest={error.digest} />
  )
}
