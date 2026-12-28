import PortalInbox from '@/components/portal/PortalInbox'

export default function Page({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; item?: string }>
}) {
  return <PortalInbox role="INSTRUCTOR" kind="notifications" searchParams={searchParams} />
}
