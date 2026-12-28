import { withErrorHandler } from '@/lib/api/response'
import { NextResponse } from 'next/server'
import { requirePermission, PERMISSIONS } from '@/lib/auth/permissions'
import { getFinanceOverviewData } from '@/lib/finance/overview'
import { unstable_cache } from 'next/cache'

const getCachedFinanceOverview = unstable_cache(
  async () => getFinanceOverviewData(),
  ['finance-overview'],
  { revalidate: 60, tags: ['finance-overview'] }
)

export const GET = withErrorHandler(async () => {
  await requirePermission(PERMISSIONS.APPROVE_PAYMENTS)

  return NextResponse.json(await getCachedFinanceOverview())
})
