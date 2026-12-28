import { EmptyState } from '@/components/shared/EmptyState'
import { redirectToLogin } from '@/lib/auth/redirect-to-login'
import { getAuthSession } from '@/lib/auth/helpers'
import { notFound } from 'next/navigation'
import { prismaUnfiltered } from '@/lib/prisma/client'
import Link from 'next/link'
import { ChevronLeft, Users, Calendar, BookOpen, UserPlus, Settings, Clock3 } from 'lucide-react'
import { getPoolWithDetails } from '@/lib/pools/operations'
import { format } from 'date-fns'
import { Metadata } from 'next'
import PoolStatusBadge from '../../../_components/PoolStatusBadge'
import MemberActions from './MemberActions'
import { MergePoolModal } from './MergePoolModal'

interface PageProps {
  params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params
  const pool = await prismaUnfiltered.examPool.findUnique({
    where: { id },
    select: { name: true },
  })
  return { title: `Pool: ${pool?.name || 'Details'} | Staff Portal` }
}

export default async function ExamPoolDetailPage({ params }: PageProps) {
  const session = await getAuthSession()
  if (!session) return await redirectToLogin()

  const { id } = await params
  const pool = await getPoolWithDetails(id, { includeAllStatuses: true, unfiltered: true })
  if (!pool) notFound()

  // Fetch sibling pools in the same event for merge selection
  const siblingPools = pool.eventId
    ? await prismaUnfiltered.examPool.findMany({
        where: {
          eventId: pool.eventId,
          id: { not: pool.id },
          status: { in: ['OPEN', 'NEAR_FULL', 'DRAFT'] },
        },
        select: {
          id: true,
          name: true,
          currentMemberCount: true,
          maxCandidates: true,
          status: true,
          allowedModules: true,
        },
      })
    : []

  return (
    <div className="mx-auto max-w-450">
      <div className="mb-6">
        <Link
          href={pool.eventId ? `/staff/exams/events/${pool.eventId}` : '/staff/exams'}
          className="hover:text-aerojet-blue inline-flex items-center gap-2 text-sm font-medium text-slate-500 dark:text-slate-400"
        >
          <ChevronLeft className="h-4 w-4" />
          Back to Event: {pool.event?.name || 'Details'}
        </Link>
      </div>

      <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <div className="mb-2 flex items-center gap-3">
            <h1 className="text-aerojet-blue text-3xl font-black tracking-tight dark:text-white">
              {pool.name}
            </h1>
            <PoolStatusBadge status={pool.status} />
          </div>
          <div className="flex flex-wrap gap-4 text-sm text-slate-500 dark:text-slate-400">
            <div className="flex items-center gap-1.5">
              <Calendar className="h-4 w-4 text-slate-400" />
              Exam Date:{' '}
              {pool.examDate ? format(new Date(pool.examDate), 'EEEE, MMM d, yyyy') : 'No Date Set'}
            </div>
            <div className="flex items-center gap-1.5">
              <Users className="h-4 w-4 text-slate-400" />
              {pool.currentMemberCount} / {pool.maxCandidates} Candidates
            </div>
          </div>
        </div>
        <div className="flex gap-3">
          <MergePoolModal
            currentPool={{
              id: pool.id,
              name: pool.name,
              currentMemberCount: pool.currentMemberCount,
              maxCandidates: pool.maxCandidates,
              status: pool.status,
              allowedModules: pool.allowedModules,
            }}
            eventPools={siblingPools.map((p) => ({
              id: p.id,
              name: p.name,
              currentMemberCount: p.currentMemberCount,
              maxCandidates: p.maxCandidates,
              status: p.status,
              allowedModules: p.allowedModules,
            }))}
          />
          <Link
            href={`/staff/exams/pools/${pool.id}/edit`}
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-600 transition-all duration-150 ease-out hover:border-slate-300 hover:shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:border-slate-600"
          >
            <Settings className="h-4 w-4" />
            Edit Details
          </Link>
          <Link
            href={`/staff/exams/pools/${pool.id}/add-candidate`}
            className="bg-aerojet-blue hover:bg-aerojet-blue/90 flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-white transition-colors"
          >
            <UserPlus className="h-4 w-4" />
            Add Candidate
          </Link>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-100 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 bg-slate-50 px-6 py-4 dark:border-slate-800 dark:bg-slate-800/50">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Booking Members</h2>
        </div>
        <div className="overflow-x-auto">
          <table data-responsive-table="cards" className="w-full text-left text-sm">
            <thead className="border-b border-slate-100 bg-slate-50 text-xs font-bold text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
              <tr>
                <th className="px-6 py-4">Student</th>
                <th className="px-6 py-4">Module</th>
                <th className="px-6 py-4">Attendance</th>
                <th className="px-6 py-4">Assigned Sitting</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pool.memberships.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-6 py-12 text-center text-slate-500 dark:text-slate-400"
                  >
                    <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-slate-50 dark:bg-slate-800/50">
                      <Users className="h-5 w-5 text-slate-300" />
                    </div>
                    <EmptyState compact title="No members in this pool yet" />
                  </td>
                </tr>
              ) : (
                pool.memberships.map((member) => (
                  <tr
                    key={member.id}
                    className="group transition-all duration-150 ease-out hover:bg-white/80 dark:hover:bg-slate-800/40"
                  >
                    <td data-cell-label="Student" className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="text-aerojet-blue flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 font-bold">
                          {member.user?.profile?.firstName?.charAt(0) || 'U'}
                          {member.user?.profile?.lastName?.charAt(0) || ''}
                        </div>
                        <div>
                          <div className="font-bold text-slate-900 dark:text-slate-100">
                            {member.user?.profile?.firstName || member.user?.profile?.lastName
                              ? `${member.user.profile.firstName || ''} ${member.user.profile.lastName || ''}`
                              : member.user?.email || 'Unknown User'}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            ID: {member.user?.studentProfile?.studentId || 'N/A'}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td data-cell-label="Module" className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <BookOpen className="text-aerojet-blue h-4 w-4" />
                        <span className="font-medium text-slate-700">
                          {member.examComponent?.course?.code || 'N/A'}
                        </span>
                      </div>
                    </td>

                    <td data-cell-label="Attendance" className="px-6 py-4">
                      {(() => {
                        const activeAssignment = member.booking?.sittingAssignments?.[0] || null
                        const attendanceStatus =
                          member.examAttendance?.status ||
                          activeAssignment?.attendanceStatus ||
                          null

                        return (
                          <span
                            className={`inline-flex items-center rounded-full px-2 py-1 text-[10px] font-bold uppercase ${
                              attendanceStatus === 'PRESENT'
                                ? 'bg-emerald-100 text-emerald-700'
                                : attendanceStatus === 'ABSENT'
                                  ? 'bg-red-100 text-red-700'
                                  : attendanceStatus === 'EXCUSED'
                                    ? 'bg-blue-100 text-blue-700'
                                    : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            {attendanceStatus || 'UNMARKED'}
                          </span>
                        )
                      })()}
                    </td>
                    <td data-cell-label="Assigned Sitting" className="px-6 py-4">
                      {(() => {
                        const activeAssignment = member.booking?.sittingAssignments?.[0] || null
                        const sitting =
                          member.examAttendance?.sitting || activeAssignment?.sitting || null

                        return sitting ? (
                          <Link
                            href={`/staff/exams/events/${pool.eventId}#sitting-${sitting.id}`}
                            className="hover:text-aerojet-blue block text-xs text-slate-600 transition-colors dark:text-slate-400 dark:hover:text-blue-400"
                          >
                            <div className="flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
                              <Clock3 className="h-3.5 w-3.5 text-slate-400" />
                              Day {sitting.dayNumber} {sitting.sessionType}
                            </div>
                            <div className="mt-1">
                              {format(new Date(sitting.startTime), 'dd MMM yyyy, h:mm a')}
                            </div>
                          </Link>
                        ) : (
                          <span className="text-xs text-slate-400">Pool time only</span>
                        )
                      })()}
                    </td>
                    <td data-cell-label="Status" className="px-6 py-4">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-1 text-[10px] font-bold uppercase ${
                          member.status === 'CONFIRMED'
                            ? 'bg-green-100 text-green-700'
                            : member.status === 'RESERVED'
                              ? 'bg-blue-100 text-blue-700'
                              : member.status === 'CANCELLED'
                                ? 'bg-red-100 text-red-700'
                                : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {member.status}
                      </span>
                    </td>
                    <td data-cell-label="Actions" className="px-6 py-4 text-right">
                      {(() => {
                        const activeAssignment = member.booking?.sittingAssignments?.[0] || null
                        const sitting =
                          member.examAttendance?.sitting || activeAssignment?.sitting || null

                        return (
                          <MemberActions
                            membershipId={member.id}
                            bookingId={member.bookingId}
                            sittingId={sitting?.id || null}
                            memberName={
                              member.user?.profile?.firstName || member.user?.profile?.lastName
                                ? `${member.user.profile.firstName || ''} ${member.user.profile.lastName || ''}`
                                : member.user?.email || 'Unknown User'
                            }
                            status={member.status}
                            poolId={pool.id}
                          />
                        )
                      })()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
