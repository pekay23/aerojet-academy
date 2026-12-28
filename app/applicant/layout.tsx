import { getAuthSession } from '@/lib/auth/helpers'
import { redirect } from 'next/navigation'
import { redirectToLogin } from '@/lib/auth/redirect-to-login'
import ApplicantSidebar from './_components/ApplicantSidebar'
import PortalTopbar from '@/components/layouts/PortalTopbar'
import TourTrigger from '@/components/Tour/TourTrigger'
import AppTour from '@/components/Tour/AppTour'
import { prismaUnfiltered } from '@/lib/prisma/client'
import type { User as _User } from '@prisma/client'
import ForcePasswordChange from './_components/ForcePasswordChange'
import {
  resolveEffectiveEnrollmentType,
  resolveEffectivePathwayCode,
} from '@/lib/enrollment/pathway'
import { getPipelineStageConfig, isPipelineEnabled } from '@/lib/admissions/state-machine'

export const dynamic = 'force-dynamic'

export default async function ApplicantLayout({ children }: { children: React.ReactNode }) {
  const session = await getAuthSession()
  if (!session) return await redirectToLogin()

  const user = session.user
  if (!['APPLICANT'].includes(user.role)) redirect('/login')

  // Single consolidated query instead of 4 sequential queries
  const dbUser = await prismaUnfiltered.user.findUnique({
    where: { id: user.id },
    select: {
      status: true,
      role: true,
      mustChangePassword: true,
      hasCompletedTour: true,
      programmeChoice: true,
      profile: { select: { firstName: true, lastName: true } },
      studentProfile: {
        select: { pathwayId: true, enrollmentType: true, pathwayRel: { select: { code: true } } },
      },
      fullTimeEnrollments: { take: 1, select: { id: true } },
      application: { select: { stage: true, programmeChoice: true } },
    },
  })

  if (
    !dbUser ||
    ['SUSPENDED', 'DELETED', 'ARCHIVED'].includes(dbUser.status) ||
    dbUser.role !== 'APPLICANT'
  ) {
    redirect('/login')
  }

  // Force password change if required
  if (dbUser.mustChangePassword) {
    return <ForcePasswordChange />
  }

  const profile = dbUser.profile
  const studentProfile = dbUser.studentProfile
  const hasFullTimeEnrollment =
    (dbUser.fullTimeEnrollments?.length ?? 0) > 0 ? { id: dbUser.fullTimeEnrollments[0].id } : null

  const effectivePathwayCode = resolveEffectivePathwayCode({
    pathwayCode: studentProfile?.pathwayRel?.code,
    enrollmentType: studentProfile?.enrollmentType,
    programmeChoice: dbUser.programmeChoice,
  })
  const effectiveEnrollmentType = resolveEffectiveEnrollmentType({
    pathwayCode: studentProfile?.pathwayRel?.code,
    enrollmentType: studentProfile?.enrollmentType,
    programmeChoice: dbUser.programmeChoice,
  })

  const hasPathway =
    !!effectivePathwayCode || !!studentProfile?.pathwayId || !!hasFullTimeEnrollment
  const isExamOnly = effectiveEnrollmentType === 'EXAM_ONLY'
  const pipelineEnabled = await isPipelineEnabled()
  const applicationStage = dbUser.application?.stage ?? null
  const enabledStageGroups = dbUser.application
    ? await getPipelineStageConfig(dbUser.application.programmeChoice)
    : undefined

  const userName = profile ? `${profile.firstName} ${profile.lastName}` : (user.email ?? '')
  const userRole = 'Applicant'

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-slate-900 focus:shadow-lg dark:focus:bg-slate-800 dark:focus:text-white"
      >
        Skip to main content
      </a>
      <ApplicantSidebar
        userName={userName}
        userRole={userRole}
        userImage={user.image ?? undefined}
        hasPathway={hasPathway}
        isExamOnly={isExamOnly}
        pipelineEnabled={pipelineEnabled}
        applicationStage={applicationStage}
        enabledStageGroups={enabledStageGroups}
      />
      <AppTour hasCompletedTour={dbUser.hasCompletedTour} userRole={userRole} />
      <main
        data-portal-content
        id="main-content"
        className="relative min-h-screen min-w-0 flex-1 overflow-x-hidden pt-16 lg:pt-0"
      >
        <PortalTopbar
          itemsEndpoint="/api/applicant/topbar-items"
          notificationsHref="/applicant/notifications"
          messagesHref="/applicant/messages"
          composeHref="/applicant/messages?compose=true"
          actions={
            <TourTrigger aria-label="Take a guided tour" title="Take a tour of this portal" />
          }
        />
        <div className="mx-auto max-w-480 p-4 sm:p-8 lg:px-8 lg:py-6">{children}</div>
      </main>
    </div>
  )
}
