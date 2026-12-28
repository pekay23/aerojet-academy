import { getAuthSession } from '@/lib/auth/helpers'
import { redirect } from 'next/navigation'
import { redirectToLogin } from '@/lib/auth/redirect-to-login'
import Link from 'next/link'
import { prismaUnfiltered } from '@/lib/prisma/client'
import { AlertTriangle } from 'lucide-react'
import StudentSidebar from './_components/StudentSidebar'
import Heartbeat from '@/components/shared/Heartbeat'
import PortalTopbar from '@/components/layouts/PortalTopbar'
import WelcomeBanner from '@/components/WelcomeBanner'
import ForcePasswordChange from '../applicant/_components/ForcePasswordChange'
import { getWelcomeMessages } from '@/lib/welcome-messages'
import { getStudentPaymentAccessLevel, getEnrollmentMilestoneStatus } from '@/lib/access-control'
import { resolveEffectivePathwayCode } from '@/lib/enrollment/pathway'
import AppTour from '@/components/Tour/AppTour'
import TourTrigger from '@/components/Tour/TourTrigger'
import { isInternalExamSystemEnabled } from '@/lib/internal-exam/engine'
import { shouldShowRevisionSupport } from '@/lib/revision/visibility'

export const dynamic = 'force-dynamic'

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const session = await getAuthSession()
  if (!session) return await redirectToLogin()

  const user = session.user

  const dbUser = await prismaUnfiltered.user.findUnique({
    where: { id: user.id },
    select: {
      status: true,
      role: true,
      mustChangePassword: true,
      registrationPaid: true,
      hasCompletedTour: true,
      profile: { select: { firstName: true, middleName: true, lastName: true } },
      studentProfile: {
        select: {
          pathwayId: true,
          pathwayRel: { select: { code: true, name: true } },
          enrollmentType: true,
        },
      },
      wallet: {
        select: { availableBalance: true, reservedBalance: true, currency: true },
      },
      fullTimeEnrollments: {
        take: 1,
        include: {
          programme: true,
          milestones: {
            orderBy: [{ yearNumber: 'asc' }, { dueDate: 'asc' }],
          },
        },
      },
    },
  })

  if (
    !dbUser ||
    ['SUSPENDED', 'DELETED', 'ARCHIVED'].includes(dbUser.status) ||
    dbUser.role !== 'STUDENT'
  ) {
    redirect('/login')
  }

  if (dbUser.mustChangePassword) {
    return (
      <ForcePasswordChange
        apiEndpoint="/api/student/profile/change-password"
        portalName="Student Portal"
      />
    )
  }

  // Pre-processed data for helpers
  const studentProfile = dbUser.studentProfile
  const effectivePathwayCode = resolveEffectivePathwayCode({
    pathwayCode: studentProfile?.pathwayRel?.code,
    enrollmentType: studentProfile?.enrollmentType,
  })
  const ftEnrollment = dbUser.fullTimeEnrollments?.[0] || null
  const preFetchedData = {
    profile: studentProfile || undefined,
    enrollment: ftEnrollment,
  }

  const userName = dbUser?.profile
    ? [dbUser.profile.firstName, dbUser.profile.middleName, dbUser.profile.lastName]
        .filter(Boolean)
        .join(' ')
    : user.name || user.email || ''
  const userRole = user.role

  const [
    unreadNotifications,
    unreadMessages,
    paymentAccessLevel,
    milestoneStatus,
    welcomeMessages,
    internalExamEnabled,
    showRevision,
  ] = await Promise.all([
    prismaUnfiltered.notification.count({ where: { userId: user.id, isRead: false } }),
    prismaUnfiltered.message.count({ where: { recipientId: user.id, isRead: false } }),
    getStudentPaymentAccessLevel(user.id, preFetchedData),
    getEnrollmentMilestoneStatus(user.id, preFetchedData),
    getWelcomeMessages(
      prismaUnfiltered as import('@/lib/welcome-messages').WelcomeMessagesPrismaClient,
      session.user.role
    ),
    isInternalExamSystemEnabled(),
    shouldShowRevisionSupport(user.id),
  ])

  const wallet = dbUser.wallet

  const hasPathway = !!studentProfile?.pathwayId || !!effectivePathwayCode

  const milestoneStatusJson = {
    ...milestoneStatus,
    milestones: milestoneStatus.milestones.map(
      (m: {
        id: string
        type: string
        yearNumber: number
        amountDue: number
        status: string
        dueDate: Date
        paidAt: Date | null
      }) => ({
        ...m,
        dueDate: m.dueDate.toISOString(),
        paidAt: m.paidAt?.toISOString() ?? null,
      })
    ),
  }

  const walletBalance = {
    available: Number(wallet?.availableBalance ?? 0),
    held: Number(wallet?.reservedBalance ?? 0),
    currency: wallet?.currency ?? 'EUR',
  }

  const paymentInfo = {
    accessLevel: paymentAccessLevel,
    milestoneStatus: milestoneStatusJson,
    walletBalance,
  }

  const firstName = dbUser?.profile?.firstName || user.name?.split(' ')[0] || ''

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 dark:bg-slate-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-slate-900 focus:shadow-lg dark:focus:bg-slate-800 dark:focus:text-white"
      >
        Skip to main content
      </a>
      <Heartbeat />
      <AppTour
        hasCompletedTour={dbUser.hasCompletedTour}
        userRole={userRole}
        data={{
          walletBalance: dbUser.wallet ? walletBalance : undefined,
          unreadNotifications,
        }}
      />
      <StudentSidebar
        userName={userName}
        userRole={userRole}
        userImage={user.image ?? undefined}
        studyPathway={effectivePathwayCode}
        notificationCount={unreadNotifications}
        messageCount={unreadMessages}
        paymentAccessLevel={paymentAccessLevel}
        internalExamEnabled={internalExamEnabled}
        showRevisionSupport={showRevision}
        hasWallet={!!dbUser.wallet}
      />
      <main
        data-portal-content
        id="main-content"
        className="relative min-w-0 flex-1 overflow-x-hidden overflow-y-auto pt-16 lg:pt-0"
      >
        <PortalTopbar
          itemsEndpoint="/api/student/topbar-items"
          notificationsHref="/student/notifications"
          messagesHref="/student/messages"
          composeHref="/student/messages?compose=true"
          welcomeMessage={welcomeMessages[0] ?? null}
          userName={firstName}
          actions={
            <TourTrigger aria-label="Take a guided tour" title="Take a tour of this portal" />
          }
        />
        {!dbUser.registrationPaid && (
          <div className="border-b border-amber-200 bg-amber-50 px-4 py-3 dark:border-amber-800 dark:bg-amber-900/20">
            <div className="mx-auto flex max-w-480 items-center gap-3">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
              <p className="text-sm font-bold text-amber-800 dark:text-amber-300">
                Registration fee unpaid.{' '}
                <Link href="/student/registration-fee" className="underline hover:no-underline">
                  Pay now
                </Link>{' '}
                to enroll in courses.
              </p>
            </div>
          </div>
        )}
        <div className="mx-auto max-w-480 p-4 sm:p-8 lg:px-8 lg:py-6">
          {hasPathway ? (
            <div className="payment-info" data-payment-info={JSON.stringify(paymentInfo)}>
              {children}
            </div>
          ) : (
            <div className="space-y-8">
              <WelcomeBanner messages={welcomeMessages} userName={firstName} />
              <div className="mx-auto max-w-lg rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center dark:border-amber-800/50 dark:bg-amber-900/10">
                <h2 className="mb-2 text-lg font-black text-amber-800 dark:text-amber-200">
                  Study Pathway Not Set
                </h2>
                <p className="text-sm text-amber-700 dark:text-amber-300">
                  Your study pathway has not been configured yet. Please contact the academy staff
                  to get your pathway assigned. Until then, portal features are restricted.
                </p>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
