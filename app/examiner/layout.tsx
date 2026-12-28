import { getAuthSession } from '@/lib/auth/helpers'
import { redirect } from 'next/navigation'
import { prismaUnfiltered } from '@/lib/prisma/client'
import ExaminerSidebar from './_components/ExaminerSidebar'
import Heartbeat from '@/components/shared/Heartbeat'
import PortalTopbar from '@/components/layouts/PortalTopbar'
import AppTour from '@/components/Tour/AppTour'
import TourTrigger from '@/components/Tour/TourTrigger'
import { Toaster } from 'sonner'

export const dynamic = 'force-dynamic'

export default async function ExaminerLayout({ children }: { children: React.ReactNode }) {
  const auth = await getAuthSession()
  if (auth?.user.role !== 'EXAMINER') redirect('/login')
  const session = auth.user

  const [dbUser, pendingExamReports, unreadNotifications] = await Promise.all([
    prismaUnfiltered.user.findUnique({
      where: { id: session.id },
      select: { hasCompletedTour: true },
    }),
    prismaUnfiltered.internalExamReport.count({
      where: { status: 'PENDING' },
    }),
    prismaUnfiltered.notification.count({ where: { userId: session.id, isRead: false } }),
  ])

  return (
    <div className="flex min-h-screen bg-slate-50/50 dark:bg-slate-950">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-slate-900 focus:shadow-lg dark:focus:bg-slate-800 dark:focus:text-white"
      >
        Skip to main content
      </a>
      <Heartbeat />
      <AppTour
        hasCompletedTour={dbUser?.hasCompletedTour ?? false}
        userRole={session.role}
        data={{ pendingExamReports, unreadNotifications }}
      />
      <ExaminerSidebar />
      <main
        data-portal-content
        id="main-content"
        className="min-w-0 flex-1 overflow-y-auto pt-16 lg:pt-0"
      >
        <PortalTopbar
          itemsEndpoint="/api/examiner/topbar-items"
          notificationsHref="/examiner/notifications"
          messagesHref="/examiner/messages"
          composeHref="/examiner/messages?compose=true"
          actions={<TourTrigger title="Take a tour of your examiner portal" />}
        />
        <div className="animate-in fade-in slide-in-from-bottom-4 mx-auto max-w-480 p-4 duration-500 motion-reduce:animate-none motion-reduce:transition-none sm:p-8 lg:px-8 lg:py-6">
          {children}
        </div>
      </main>
      <Toaster position="top-right" richColors />
    </div>
  )
}
