import PortalInbox from '@/components/portal/PortalInbox'

export default function Page({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; item?: string }>
}) {
  return <PortalInbox role="EXAMINER" kind="notifications" searchParams={searchParams} />
}
