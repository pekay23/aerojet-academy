import 'server-only'
import { redirectToLogin } from '@/lib/auth/redirect-to-login'

import { Metadata } from 'next'
import { getAuthSession } from '@/lib/auth/helpers'
import { prismaUnfiltered } from '@/lib/prisma/client'
import { calculateAttendancePercentage } from '@/lib/attendance'
import { getLicenseProgress } from '@/lib/license/progress'
import { getStudentStatus } from '@/lib/access-control'
import PrintButton from './PrintButton'
import { PageTransition } from '@/components/shared/PageTransition'
import ExamResultsTable from './_components/ExamResultsTable'
import EnrolmentTable from './_components/EnrolmentTable'

export const metadata: Metadata = {
  title: 'Academic Transcript | Student Portal',
  description: 'Your Academy-issued academic record.',
}

export default async function TranscriptPage() {
  const session = await getAuthSession()
  if (!session || session.user.role !== 'STUDENT') return await redirectToLogin()

  const { isFullTime, isExamOnly, isModular } = await getStudentStatus(session.user.id)
  const showEnrollments = isFullTime
  const showLicenseProgress = isFullTime

  const [profile, enrollments, results, attendance, licenseProgress] = await Promise.all([
    prismaUnfiltered.studentProfile.findUnique({
      where: { userId: session.user.id },
      select: {
        studentId: true,
        enrollmentType: true,
        enrollmentDate: true,
        graduationDate: true,
        currentYearNumber: true,
        currentSemesterNumber: true,
        user: { select: { profile: { select: { firstName: true, lastName: true } }, email: true } },
        pathwayRel: { select: { name: true } },
      },
    }),
    prismaUnfiltered.enrollment.findMany({
      where: { userId: session.user.id, deletedAt: null },
      select: {
        status: true,
        completedAt: true,
        course: { select: { code: true, name: true } },
      },
      orderBy: { createdAt: 'asc' },
    }),
    prismaUnfiltered.examResult.findMany({
      where: { userId: session.user.id, deletedAt: null },
      select: {
        moduleCode: true,
        percentage: true,
        passed: true,
        examCategory: true,
        attemptType: true,
        createdAt: true,
        exam: {
          select: {
            examDate: true,
            examComponent: { select: { course: { select: { code: true, name: true } } } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    }),
    calculateAttendancePercentage(session.user.id),
    getLicenseProgress(session.user.id),
  ])

  const resultsNumber = results.map((r) => ({
    ...r,
    percentage: r.percentage ? Number(r.percentage) : null,
  }))

  const fullName = profile?.user.profile
    ? `${profile.user.profile.firstName} ${profile.user.profile.lastName}`
    : (profile?.user.email ?? 'Student')

  const _moduleName = (r: (typeof results)[number]) =>
    r.exam?.examComponent?.course?.name ?? r.moduleCode ?? '—'
  const _moduleCode = (r: (typeof results)[number]) =>
    r.exam?.examComponent?.course?.code ?? r.moduleCode ?? '—'

  return (
    <PageTransition>
      <div className="space-y-6 print:space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-3xl font-black tracking-tight text-blue-800 dark:text-white print:text-2xl">
              Academic Transcript
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {isExamOnly || isModular
                ? 'Summary of your EASA examination results. This is not an official EASA certificate.'
                : 'Academy-issued record. This is not an official EASA certificate. No grade-point average is computed — this is an EASA Part-147 training record.'}
            </p>
          </div>
          <PrintButton />
        </div>

        {/* Identity */}
        <div className="grid grid-cols-2 gap-3 rounded-2xl border border-slate-100 bg-white p-5 text-sm sm:grid-cols-4 dark:border-slate-800 dark:bg-slate-900">
          <Field label="Name" value={fullName} />
          <Field label="Student ID" value={profile?.studentId ?? '—'} />
          <Field
            label="Pathway"
            value={profile?.pathwayRel?.name ?? profile?.enrollmentType ?? '—'}
          />
          {isFullTime && (
            <Field
              label="Current Term"
              value={`Year ${profile?.currentYearNumber ?? 1}, Sem ${profile?.currentSemesterNumber ?? 1}`}
            />
          )}
          <Field
            label="Enrolled"
            value={profile?.enrollmentDate?.toLocaleDateString('en-GB') ?? '—'}
          />
          <Field
            label="Graduated"
            value={profile?.graduationDate?.toLocaleDateString('en-GB') ?? '—'}
          />
          {isFullTime && (
            <Field
              label="Attendance"
              value={attendance.total > 0 ? `${attendance.percentage}%` : 'N/A'}
            />
          )}
        </div>

        {/* Exam results */}
        <Section title="Examination Record">
          <ExamResultsTable results={resultsNumber} />
        </Section>

        {showEnrollments && (
          <Section title="Course Enrolment Record">
            <EnrolmentTable enrollments={enrollments} />
          </Section>
        )}

        {showLicenseProgress && licenseProgress.length > 0 && (
          <Section title="License Progress">
            <div className="space-y-2">
              {licenseProgress.map((lp) => (
                <div
                  key={lp.licenseCategoryId}
                  className="flex items-center justify-between text-sm"
                >
                  <span className="font-bold">
                    {lp.code} — {lp.name}
                  </span>
                  <span className="text-slate-500">
                    {lp.passedCount}/{lp.totalRequired} modules ({lp.percentage}%)
                  </span>
                </div>
              ))}
            </div>
          </Section>
        )}

        <p className="text-xs text-slate-400 print:mt-6">
          Generated {new Date().toLocaleString('en-GB')} · Aerojet Aviation Training Academy (EASA
          Part-147)
        </p>
      </div>
    </PageTransition>
  )
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] font-black tracking-widest text-slate-400 uppercase">{label}</p>
      <p className="font-medium text-slate-800 dark:text-slate-200">{value}</p>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-100 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <h2 className="mb-3 text-xs font-black tracking-widest text-slate-400 uppercase">{title}</h2>
      {children}
    </div>
  )
}
