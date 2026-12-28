import { redirectToLogin } from '@/lib/auth/redirect-to-login'

import { getAuthSession } from '@/lib/auth/helpers'
import { prismaUnfiltered } from '@/lib/prisma/client'
import { getStudentStatus } from '@/lib/access-control'
import { Calendar as _CalendarIcon } from 'lucide-react'
import AcademicCalendar, { type UnifiedCalendarEvent } from '@/components/calendar/AcademicCalendar'
import { createCalendarEvent, updateCalendarEvent, deleteCalendarEvent } from '../actions'

export default async function StudentAcademicCalendarPage() {
  const session = await getAuthSession()
  if (!session || session.user.role !== 'STUDENT') return await redirectToLogin()

  const userId = session.user.id

  const { enrollmentType: resolvedEnrollmentType } = await getStudentStatus(userId)

  const [personalEvents, examBookings, enrollments, adminEvents, sittingAssignments] =
    await Promise.all([
      prismaUnfiltered.studentCalendarEvent.findMany({
        where: { userId },
        orderBy: { startDate: 'asc' },
        take: 200,
      }),
      prismaUnfiltered.examBooking.findMany({ where: { userId, deletedAt: null }, take: 100 }),
      prismaUnfiltered.enrollment.findMany({
        where: { userId, deletedAt: null, status: { in: ['ACTIVE', 'APPROVED', 'ENROLLED'] } },
        include: { course: { include: { classes: true } } },
        take: 50,
      }),
      prismaUnfiltered.adminCalendarEvent.findMany({
        where: {
          deletedAt: null,
          OR: [
            { visibleTo: { in: ['ALL', 'STUDENTS', 'EXAM_ONLY', 'MODULAR', 'FULL_TIME'] } },
            { visibleTo: 'SPECIFIC_USER', targetUserId: userId },
          ],
        },
        take: 200,
      }),
      prismaUnfiltered.examSittingAssignment.findMany({
        where: { userId, status: { not: 'CANCELLED' } },
        include: {
          sitting: {
            include: {
              event: { select: { name: true } },
              examComponent: { select: { code: true, name: true } },
            },
          },
        },
        take: 200,
      }),
    ])

  const enrollmentType = resolvedEnrollmentType || 'UNKNOWN'
  const events: UnifiedCalendarEvent[] = []
  const assignedBookingIds = new Set(sittingAssignments.map((assignment) => assignment.bookingId))

  // Personal
  personalEvents.forEach((evt) => {
    events.push({
      id: evt.id,
      dbId: evt.id,
      title: evt.title,
      description: evt.description,
      startDate: evt.startDate.toISOString(),
      endDate: evt.endDate?.toISOString() || null,
      color: evt.color || '#f59e0b',
      source: 'personal',
      editable: true,
      visibleTo: 'PRIVATE',
    })
  })

  // Exams
  examBookings.forEach((exam) => {
    if (assignedBookingIds.has(exam.id)) return
    if (exam.examDate) {
      events.push({
        id: `exam-${exam.id}`,
        dbId: exam.id,
        title: `Exam: ${exam.moduleCode || 'Module'}`,
        description: `Status: ${exam.status}`,
        startDate: exam.examDate.toISOString(),
        endDate: null,
        color: '#FF4F33',
        source: 'exam',
        editable: false,
        visibleTo: 'STUDENT',
      })
    }
  })

  // Classes
  enrollments.forEach((enrollment) => {
    enrollment.course?.classes?.forEach((cls) => {
      if (cls.startDate) {
        events.push({
          id: `class-${cls.id}`,
          dbId: cls.id,
          title: cls.name || `Class: ${enrollment.course.code}`,
          startDate: cls.startDate.toISOString(),
          endDate: cls.endDate?.toISOString() || null,
          color: '#4A72E8',
          source: 'class',
          editable: false,
          visibleTo: 'STUDENT',
          recurrenceType: cls.recurrenceType,
          recurrenceDays: cls.recurrenceDays,
          recurrenceUntil: cls.recurrenceUntil?.toISOString() || null,
        })
      }
    })
  })

  // Admin Broadcasts
  adminEvents.forEach((evt) => {
    if (evt.visibleTo === 'EXAM_ONLY' && enrollmentType !== 'EXAM_ONLY') return
    if (evt.visibleTo === 'MODULAR' && enrollmentType !== 'MODULAR') return
    if (evt.visibleTo === 'FULL_TIME' && enrollmentType !== 'FULL_TIME') return
    events.push({
      id: `admin-${evt.id}`,
      dbId: evt.id,
      title: evt.title,
      description: evt.description,
      startDate: evt.startDate.toISOString(),
      endDate: evt.endDate?.toISOString() || null,
      color: evt.color || '#8b5cf6',
      source: 'admin',
      editable: false,
      visibleTo: 'ALL',
    })
  })

  // Sitting Assignments
  sittingAssignments.forEach((assignment) => {
    const sitting = assignment.sitting
    if (sitting?.startTime) {
      events.push({
        id: `sitting-${assignment.id}`,
        dbId: assignment.id,
        title: `Exam Sitting: ${sitting.examComponent?.code || 'Module'}`,
        description: `${sitting.event?.name} — ${sitting.sessionType} session`,
        startDate: sitting.startTime.toISOString(),
        endDate: sitting.endTime?.toISOString() || null,
        color: '#FF4F33',
        source: 'exam',
        editable: false,
        visibleTo: 'STUDENT',
      })
    }
  })

  async function handleSave(data: Parameters<typeof createCalendarEvent>[0], editingId?: string) {
    'use server'
    return editingId ? updateCalendarEvent(editingId, data) : createCalendarEvent(data)
  }

  async function handleDelete(dbId: string) {
    'use server'
    return deleteCalendarEvent(dbId)
  }

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 mx-auto max-w-350 space-y-8 duration-700">
      <div>
        <h1 className="text-3xl font-black tracking-tight text-blue-800 uppercase dark:text-white">
          Academic Calendar
        </h1>
        <p className="mt-1 text-sm font-medium text-slate-500 dark:text-slate-400">
          Plan your studies with high-fidelity Week & Month schedules.
        </p>
      </div>

      <AcademicCalendar
        events={events}
        currentUserId={userId}
        canCreate={true}
        onSave={handleSave}
        onDelete={handleDelete}
      />
    </div>
  )
}
