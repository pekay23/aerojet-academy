import { redirectToLogin } from '@/lib/auth/redirect-to-login'
import { getAuthSession } from '@/lib/auth/helpers'
import { notFound } from 'next/navigation'
import { prismaUnfiltered } from '@/lib/prisma/client'
import Link from 'next/link'
import { ArrowLeft, Download } from 'lucide-react'
import { Metadata } from 'next'
import { serializePrisma } from '@/lib/utils/serialization'
import { ProtectedImage } from '@/components/ProtectedImage'
import { proxyImageUrl } from '@/lib/storage/signed-url'
import StudentDetailTabs from './_components/StudentDetailTabs'
import type { SerializedStudent, SerializedExamComponent } from '@/lib/staff/types'
import EditProfileDialog from '@/app/staff/users/[id]/_components/EditProfileDialog'
import EditProfilePhotoDialog from '@/app/staff/users/[id]/_components/EditProfilePhotoDialog'
import { compareNatural } from '@/lib/utils/natural-sort'
import {
  getCachedExamComponents,
  getCachedAcademicYears,
  getCachedSemesters,
} from '@/lib/cached-queries'

export const metadata: Metadata = { title: 'Student Details | Staff Portal' }
export const dynamic = 'force-dynamic'

interface Props {
  params: Promise<{ id: string }>
  searchParams: Promise<{ tab?: string }>
}

export default async function StudentManagementPage({ params, searchParams }: Props) {
  const session = await getAuthSession()
  if (!session) return await redirectToLogin()

  const { id } = await params
  const { tab } = await searchParams

  // Resolve slug to user ID via SQL instead of loading all users into memory
  let targetId = id
  if (!id.match(/^[0-9a-f-]{36}$|^c[a-z0-9]{24,}$/i)) {
    const slugMatch = await prismaUnfiltered.$queryRaw<{ id: string }[]>`
      SELECT u.id FROM "users" u
      JOIN "profiles" p ON p."userId" = u.id
      WHERE u."deletedAt" IS NULL
        AND u."role" IN ('STUDENT', 'APPLICANT')
        AND lower(
          regexp_replace(
            regexp_replace(
              trim(lower(concat_ws(' ', p."firstName", p."lastName"))),
              '[^\\w\\s-]', '', 'g'
            ),
            '\\s+', '-', 'g'
          )
        ) = ${id}
      LIMIT 1
    `
    if (slugMatch.length > 0) targetId = slugMatch[0].id
  }

  // Fetch comprehensive student data
  const student = await prismaUnfiltered.user.findUnique({
    where: { id: targetId, role: { in: ['STUDENT', 'APPLICANT'] } },
    include: {
      profile: true,
      studentProfile: {
        include: {
          academicYear: { select: { id: true, name: true } },
          semester: { select: { id: true, name: true } },
          pathwayRel: { select: { id: true, code: true, name: true } },
          licenseTargets: {
            include: { licenseCategory: { select: { id: true, code: true, name: true } } },
          },
        },
      },
      wallet: true,
      enrollments: {
        include: {
          course: true,
          grades: { orderBy: { assessmentDate: 'desc' } },
        },
      },
      examResults: {
        include: {
          exam: {
            include: {
              examComponent: { include: { course: { select: { name: true, code: true } } } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      },
      examBookings: {
        where: { deletedAt: null },
        include: {
          examAttendance: true,
          sittingAssignments: {
            where: { status: { in: ['ASSIGNED', 'CONFIRMED', 'ATTENDED', 'ABSENT', 'EXCUSED'] } },
            include: { sitting: true },
            orderBy: { assignedAt: 'desc' },
          },
          exam: {
            include: {
              examComponent: { include: { course: { select: { name: true, code: true } } } },
            },
          },
          event: { select: { id: true, name: true, startDate: true, endDate: true } },
          course: { select: { id: true, name: true, code: true } },
        },
        orderBy: { examDate: 'desc' },
      },
      examBundles: {
        orderBy: { createdAt: 'desc' },
      },
      payments: {
        orderBy: { createdAt: 'desc' },
      },
      attendanceRecords: {
        orderBy: { date: 'desc' },
        take: 100,
        include: {
          class: { select: { name: true, course: { select: { name: true, code: true } } } },
        },
      },
      referralsReceived: {
        include: {
          referrer: {
            include: { profile: true },
          },
        },
      },
      referralsMade: {
        include: {
          referee: {
            include: { profile: true },
          },
        },
        orderBy: { createdAt: 'desc' },
      },
    },
  })

  if (!student) notFound()

  // Fetch all supplementary data in parallel
  const [
    walletTransactions,
    fullTimeEnrollments,
    modularEnrollments,
    examComponentsRaw,
    upcomingEvents,
    academicYears,
    semesters,
    studyPathways,
  ] = await Promise.all([
    student.wallet
      ? prismaUnfiltered.walletTransaction.findMany({
          where: { walletId: student.wallet.id },
          orderBy: { createdAt: 'desc' },
          take: 100,
        })
      : Promise.resolve([]),
    prismaUnfiltered.fullTimeEnrollment.findMany({
      where: { studentId: targetId },
      include: {
        programme: { select: { code: true, name: true } },
        ojtPeriods: { orderBy: { startDate: 'desc' } },
        milestones: { orderBy: [{ yearNumber: 'asc' }, { createdAt: 'asc' }] },
      },
      take: 50,
    }),
    prismaUnfiltered.modularEnrollment.findMany({
      where: { studentId: targetId },
      include: {
        package: { select: { id: true, name: true } },
      },
      take: 50,
    }),
    getCachedExamComponents(),
    prismaUnfiltered.examEvent.findMany({
      where: { status: { in: ['OPEN', 'DRAFT'] }, startDate: { gte: new Date() } },
      orderBy: { startDate: 'asc' },
      take: 50,
    }),
    getCachedAcademicYears(),
    getCachedSemesters(),
    prismaUnfiltered.studyPathwayModel?.findMany?.() ?? [],
  ])

  // Natural sort by module code (M1, M2, M3... M10, M12 instead of M1, M10, M12)
  // and remove any duplicates by code (keep first occurrence)
  const seenCourse = new Set<string>()
  const examComponents = examComponentsRaw
    .filter((ec) => {
      const courseId = ec.courseId || ''
      if (seenCourse.has(courseId)) return false
      seenCourse.add(courseId)
      return true
    })
    .sort((a, b) => compareNatural(a.code || '', b.code || ''))

  // Resolve staff names for transactions and payments
  const staffIds = new Set<string>()
  walletTransactions.forEach((t) => t.createdBy && staffIds.add(t.createdBy))
  student.payments?.forEach((p) => p.approvedBy && staffIds.add(p.approvedBy))

  const staffUsers =
    staffIds.size > 0
      ? await prismaUnfiltered.user.findMany({
          where: { id: { in: Array.from(staffIds) } },
          select: { id: true, profile: { select: { firstName: true, lastName: true } } },
        })
      : []

  const staffMap = Object.fromEntries(
    staffUsers.map((u) => [
      u.id,
      u.profile ? `${u.profile.firstName} ${u.profile.lastName}` : 'Staff',
    ])
  )

  const enrichedWalletTransactions = walletTransactions.map((t) => ({
    ...t,
    staffName: t.createdBy ? staffMap[t.createdBy] : null,
  }))

  const enrichedPayments =
    student.payments?.map((p) => ({
      ...p,
      staffName: p.approvedBy ? staffMap[p.approvedBy] : null,
    })) || []

  // Serialize data for client components
  const serializedStudent = serializePrisma({
    ...student,
    password: undefined,
    walletTransactions: enrichedWalletTransactions,
    payments: enrichedPayments,
    fullTimeEnrollments,
    modularEnrollments,
  }) as unknown as SerializedStudent as unknown as SerializedStudent

  const serializedExamComponents = serializePrisma(
    examComponents
  ) as unknown as SerializedExamComponent[] as unknown as SerializedExamComponent[]
  const serializedUpcomingEvents = serializePrisma(upcomingEvents)
  const serializedAcademicYears = serializePrisma(academicYears)
  const serializedSemesters = serializePrisma(semesters)
  const serializedStudyPathways = serializePrisma(studyPathways)

  const fullName = student.profile
    ? [student.profile.firstName, student.profile.middleName, student.profile.lastName]
        .filter(Boolean)
        .join(' ')
    : student.email

  const initials = student.profile
    ? `${student.profile.firstName?.[0]}${student.profile.lastName?.[0]}`
    : student.email[0].toUpperCase()

  return (
    <div className="min-h-screen min-w-0 px-3 py-4 sm:px-5 sm:py-6 lg:px-8">
      {/* Header */}
      <div className="mb-5 sm:mb-6">
        <Link
          href="/staff/users?tab=students"
          className="mb-3 inline-flex min-h-10 items-center gap-2 text-sm font-bold text-slate-600 transition-colors hover:text-slate-800 dark:text-slate-400"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Students
        </Link>

        <div className="flex flex-wrap items-start gap-x-3 gap-y-4 sm:gap-x-5">
          <div className="relative">
            <div className="bg-aerojet-blue relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl text-lg font-black text-white shadow-md sm:h-20 sm:w-20 sm:rounded-2xl sm:text-2xl">
              {student.profile?.profilePhotoUrl ? (
                <ProtectedImage
                  src={proxyImageUrl(student.profile.profilePhotoUrl, 'profile-photos')}
                  alt={fullName}
                  width={80}
                  height={80}
                  className="object-cover"
                  priority
                />
              ) : (
                initials
              )}
            </div>
            <EditProfilePhotoDialog
              userId={student.id}
              currentPhotoUrl={student.profile?.profilePhotoUrl ?? null}
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h1 className="text-xl leading-tight font-black break-words text-slate-800 sm:text-2xl dark:text-white">
                {fullName}
              </h1>
              <div className="[&_button]:min-h-10 [&_button]:text-slate-600 dark:[&_button]:text-slate-300">
                <EditProfileDialog
                  userId={student.id}
                  initialData={{
                    firstName: student.profile?.firstName || '',
                    middleName: student.profile?.middleName || '',
                    lastName: student.profile?.lastName || '',
                    email: student.email,
                    personalEmail: student.personalEmail,
                    phone: student.profile?.phone || '',
                    nationality: student.profile?.nationality || '',
                    dateOfBirth: student.profile?.dateOfBirth,
                  }}
                />
              </div>
            </div>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-500 dark:text-slate-400">
              <span className="font-mono">{student.studentProfile?.studentId ?? '—'}</span>
              {student.studentProfile?.pathwayRel && (
                <>
                  <span className="h-1 w-1 rounded-full bg-slate-300" />
                  <span>{student.studentProfile.pathwayRel.name}</span>
                </>
              )}
              {student.studentProfile?.academicYear && (
                <>
                  <span className="h-1 w-1 rounded-full bg-slate-300" />
                  <span>{student.studentProfile.academicYear.name}</span>
                </>
              )}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase ${
                  student.status === 'ACTIVE'
                    ? 'bg-emerald-100 text-emerald-700'
                    : student.status === 'SUSPENDED'
                      ? 'bg-amber-100 text-amber-700'
                      : 'bg-slate-100 text-slate-500'
                }`}
              >
                {student.status}
              </span>
              {student.studentProfile?.enrollmentType && (
                <span className="bg-aerojet-blue/10 text-aerojet-blue rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase">
                  {student.studentProfile.enrollmentType.replace(/_/g, ' ')}
                </span>
              )}
              <a
                href={`/api/pdf/staff/student-transcript/${student.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-10 items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700 transition-colors hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-300"
              >
                <Download className="h-3 w-3" />
                Transcript PDF
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs (client component) */}
      <StudentDetailTabs
        student={serializedStudent}
        examComponents={serializedExamComponents}
        upcomingEvents={serializedUpcomingEvents}
        academicYears={serializedAcademicYears}
        semesters={serializedSemesters}
        studyPathways={serializedStudyPathways}
        initialTab={tab || 'profile'}
        staffId={session.user.id}
        staffRole={session.user.role}
      />
    </div>
  )
}
