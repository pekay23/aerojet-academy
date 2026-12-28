'use client'

import { useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { User, ClipboardCheck, Wallet, BookOpen, FileText, Route } from 'lucide-react'
import MotionTabs from '@/components/ui/MotionTabs'

import ProfileTab from './ProfileTab'
import ExamsTab from './ExamsTab'
import WalletTab from './WalletTab'
import AcademicTab from './AcademicTab'
import AdminNotesTab from './AdminNotesTab'
import JourneyTab from './JourneyTab'
import PracticalTab from './PracticalTab'

const TABS = [
  { key: 'profile', label: 'Profile', icon: User },
  { key: 'journey', label: 'Journey', icon: Route },
  { key: 'exams', label: 'Exams', icon: ClipboardCheck },
  { key: 'wallet', label: 'Wallet', icon: Wallet },
  { key: 'academic', label: 'Academic', icon: BookOpen },
  { key: 'notes', label: 'Admin Notes', shortLabel: 'Notes', icon: FileText },
]

type TabKey = (typeof TABS)[number]['key']

import type { SerializedStudent, SerializedExamComponent } from '@/lib/staff/types'

type UpcomingEvent = { id: string; name: string; startDate: string }
type AcademicYearOption = { id: string; name: string; startDate: string | Date }
type SemesterOption = { id: string; name: string; startDate: string | Date }
type StudyPathwayOption = { id: string; code: string; name: string }

interface Props {
  student: SerializedStudent
  examComponents: SerializedExamComponent[]
  upcomingEvents: UpcomingEvent[]
  academicYears: AcademicYearOption[]
  semesters: SemesterOption[]
  studyPathways: StudyPathwayOption[]
  initialTab: string
  staffId: string
  staffRole: string
}

export default function StudentDetailTabs({
  student,
  examComponents,
  upcomingEvents,
  academicYears,
  semesters,
  studyPathways: _studyPathways,
  initialTab,
  staffId,
  staffRole,
}: Props) {
  const router = useRouter()
  const [activeTab, setActiveTab] = useState<TabKey>(
    TABS.find((t) => t.key === initialTab)?.key || 'profile'
  )

  const handleTabChange = useCallback(
    (tab: string) => {
      setActiveTab(tab as TabKey)
      router.replace(`/staff/students/${student.id}?tab=${tab}`, { scroll: false })
    },
    [router, student.id]
  )

  const handleRefresh = useCallback(() => {
    router.refresh()
  }, [router])

  return (
    <div className="min-w-0">
      {/* Tab Navigation */}
      <div className="rounded-2xl border border-slate-100 bg-white p-3 shadow-sm sm:p-5 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <MotionTabs
            tabs={TABS}
            activeTab={activeTab}
            onChange={handleTabChange}
            layoutId="student-detail-tab"
            ariaLabel="Student detail sections"
            className="grid w-full grid-cols-2 min-[400px]:grid-cols-3 sm:flex sm:flex-wrap sm:rounded-2xl"
          />
        </div>

        {/* Tab Content */}
        <div className="min-w-0 pt-4 sm:pt-6">
          {activeTab === 'profile' && <ProfileTab student={student} onRefresh={handleRefresh} />}
          {activeTab === 'journey' && <JourneyTab student={student} />}
          {activeTab === 'exams' && (
            <ExamsTab
              student={student}
              examComponents={examComponents}
              upcomingEvents={upcomingEvents}
              academicYears={academicYears}
              semesters={semesters}
              onRefresh={handleRefresh}
            />
          )}
          {activeTab === 'wallet' && <WalletTab student={student} onRefresh={handleRefresh} />}
          {activeTab === 'academic' && <AcademicTab student={student} onRefresh={handleRefresh} />}
          {activeTab === 'notes' && (
            <AdminNotesTab
              student={student}
              onRefresh={handleRefresh}
              staffId={staffId}
              staffRole={staffRole}
            />
          )}
          {activeTab === 'practical' && (
            <PracticalTab student={student} onRefresh={handleRefresh} />
          )}
        </div>
      </div>
    </div>
  )
}
