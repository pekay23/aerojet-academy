'use client'
import { EmptyState } from '@/components/shared/EmptyState'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import {
  Search,
  Users,
  GraduationCap,
  RefreshCw,
  CheckSquare,
  Square,
  CheckCircle2,
  AlertTriangle,
  Trash2,
  Mail,
  LockOpen,
  Archive,
} from 'lucide-react'
import StudentDetailPanel from './StudentDetailPanel'

import Image from 'next/image'

import TablePagination from './TablePagination'
import BulkActionsDropdown from './BulkActionsDropdown'
import {
  bulkUpdateUserStatus,
  bulkDeleteUsers,
  bulkArchiveUsers,
  bulkBypassPasswordChange,
} from '../actions/index'
import { toast } from 'sonner'
import { CurrencyDisplay, CurrencyToggle } from '@/components/shared/CurrencyDisplay'

interface Student {
  id: string
  email: string
  personalEmail?: string | null
  academyEmail?: string | null
  status: string
  emailVerified?: string | null
  createdAt: string
  profile?: {
    firstName: string
    middleName?: string | null
    lastName: string
    phone?: string | null
    nationality?: string | null
    dateOfBirth?: string | null
    profilePhotoUrl?: string | null
  } | null
  studentProfile?: {
    studentId?: string | null
    programType?: string | null
    cohort?: string | null
    licenceCategory?: string | null
    enrolledAt?: string | null
  } | null
  wallet?: { availableBalance: number; balance: number; currency: string } | null
  enrollments?: { id: string; status: string; course: { code: string; name: string } }[]
}

const STATUS_FILTERS = [
  { key: 'all', label: 'All Students' },
  { key: 'active', label: 'Active' },
  { key: 'suspended', label: 'Suspended' },
  { key: 'archived', label: 'Archived' },
]

const STATUS_STYLE: Record<string, string> = {
  ACTIVE: 'bg-emerald-100 text-emerald-700',
  SUSPENDED: 'bg-amber-100 text-amber-700',
  ARCHIVED: 'bg-slate-100 text-slate-500',
  PENDING: 'bg-blue-100 text-blue-700',
}

export default function StudentsTable({
  initialCounts,
}: {
  initialCounts: Record<string, number>
}) {
  const [students, setStudents] = useState<Student[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<Student | null>(null)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(25)
  const [viewCurrency, setViewCurrency] = useState('EUR')

  // paged is now the raw students array since the server handles slicing
  const paged = students

  const fetchStudents = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        status: filter,
        search,
        page: page.toString(),
        limit: perPage.toString(),
      })
      const res = await fetch(`/api/staff/students?${params}`)
      const data = await res.json()

      if (data.success) {
        setStudents(data.data ?? [])
        setTotal(data.meta?.total ?? 0)
      } else {
        setStudents([])
        setTotal(0)
      }
    } finally {
      setLoading(false)
    }
  }, [filter, search, page, perPage])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPage(1)
  }, [filter, search])

  useEffect(() => {
    const t = setTimeout(fetchStudents, search ? 350 : 0)
    return () => clearTimeout(t)
  }, [fetchStudents, search])

  // Keep selected in sync after refresh
  const handleActionComplete = () => {
    fetchStudents()
    setSelected(null)
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-slate-400">{initialCounts.all ?? total} registered students</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={fetchStudents}
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600 transition-all duration-150 ease-out hover:border-slate-300 hover:shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:border-slate-600"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>

          <Link
            href="/staff/students/import"
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600 transition-all duration-150 ease-out hover:border-slate-300 hover:shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:border-slate-600"
          >
            <Users className="h-3.5 w-3.5 text-blue-600" />
            Import Students
          </Link>

          <CurrencyToggle value={viewCurrency} onChange={setViewCurrency} size="sm" />

          <BulkActionsDropdown
            selectedIds={selectedIds}
            onClear={() => setSelectedIds([])}
            actions={[
              {
                label: 'Activate',
                icon: CheckCircle2,
                variant: 'success',
                confirmTitle: 'Activate Students',
                confirmMessage: `Are you sure you want to activate ${selectedIds.length} selected students?`,
                onClick: async (ids) => {
                  const res = await bulkUpdateUserStatus(ids, 'ACTIVE')
                  if (res.success) {
                    toast.success(`Activated ${ids.length} students`)
                    fetchStudents()
                  } else toast.error(res.error)
                },
              },
              {
                label: 'Suspend',
                icon: AlertTriangle,
                variant: 'warning',
                confirmTitle: 'Suspend Students',
                confirmMessage: `Are you sure you want to suspend ${selectedIds.length} selected students?`,
                onClick: async (ids) => {
                  const res = await bulkUpdateUserStatus(ids, 'SUSPENDED')
                  if (res.success) {
                    toast.success(`Suspended ${ids.length} students`)
                    fetchStudents()
                  } else toast.error(res.error)
                },
              },
              {
                label: 'Send Credentials',
                icon: Mail,
                variant: 'primary',
                confirmTitle: 'Send Login Credentials',
                confirmMessage: `This will generate new temporary passwords and email login credentials to ${selectedIds.length} selected students.`,
                onClick: async (ids) => {
                  try {
                    const res = await fetch('/api/admin/bulk-send-credentials', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ users: ids.map((id) => ({ userId: id })) }),
                    })
                    const data = await res.json()
                    if (!res.ok) throw new Error(data.error || 'Failed')
                    toast.success(`Credentials sent to ${data.data.summary.sent} students`)
                    fetchStudents()
                  } catch (err: unknown) {
                    const message = err instanceof Error ? err.message : 'Failed'
                    toast.error(message)
                  }
                },
              },
              students.filter((s) => selectedIds.includes(s.id)).length > 0 &&
              students
                .filter((s) => selectedIds.includes(s.id))
                .every((s) => s.status === 'ARCHIVED')
                ? {
                    label: 'Permanently Delete',
                    icon: Trash2,
                    variant: 'danger',
                    confirmTitle: 'Permanently Delete Students',
                    confirmMessage: `Are you sure you want to permanently delete ${selectedIds.length} students? This cannot be undone.`,
                    onClick: async (ids) => {
                      const res = await bulkDeleteUsers(ids)
                      if (res.success) {
                        toast.success(`Permanently deleted ${ids.length} students`)
                        fetchStudents()
                      } else toast.error(res.error)
                    },
                  }
                : {
                    label: 'Archive',
                    icon: Archive,
                    variant: 'warning',
                    confirmTitle: 'Archive Students',
                    confirmMessage: `Are you sure you want to archive ${selectedIds.length} students?`,
                    onClick: async (ids) => {
                      const res = await bulkArchiveUsers(ids)
                      if (res.success) {
                        toast.success(`Archived ${ids.length} students`)
                        fetchStudents()
                      } else toast.error(res.error)
                    },
                  },
              {
                label: 'Bypass PW Change',
                icon: LockOpen,
                variant: 'primary',
                confirmTitle: 'Bypass Password Change',
                confirmMessage: `Are you sure you want to bypass the required password change for ${selectedIds.length} selected students?`,
                onClick: async (ids) => {
                  const res = await bulkBypassPasswordChange(ids)
                  if (res.success) {
                    toast.success(`Bypassed password change for ${ids.length} students`)
                    fetchStudents()
                  } else toast.error(res.error)
                },
              },
              {
                label: 'Send Email',
                icon: Mail,
                variant: 'default',
                onClick: async (ids) => {
                  const selectedEmails = students
                    .filter((s) => ids.includes(s.id))
                    .map((s) => s.email)
                    .filter(Boolean)
                  if (selectedEmails.length > 0) {
                    const link = document.createElement('a')
                    link.href = `mailto:${selectedEmails.join(',')}`
                    link.click()
                  }
                },
              },
            ]}
          />
        </div>
      </div>

      {/* Split Panel */}
      <div className="flex h-[calc(100vh-300px)] min-h-125 overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        {/* Left: List */}
        <div className="flex w-full shrink-0 flex-col border-r border-slate-100 lg:w-95 xl:w-105 dark:border-slate-800">
          {/* Search + Filters */}
          <div className="space-y-3 border-b border-slate-100 p-4 dark:border-slate-800">
            <div className="relative">
              <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="students-search"
                name="students-search"
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, ID, email..."
                className="focus:ring-aerojet-sky w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-4 pl-9 text-sm outline-none focus:ring-2 dark:border-slate-700 dark:bg-slate-800/50"
                autoComplete="off"
              />
            </div>
            <div
              className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
              style={{ scrollbarWidth: 'none' }}
            >
              <button
                onClick={() => {
                  if (selectedIds.length === paged.length && paged.length > 0) {
                    setSelectedIds([])
                  } else {
                    setSelectedIds(paged.map((s) => s.id))
                  }
                }}
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-all ${
                  selectedIds.length === paged.length && paged.length > 0
                    ? 'border-aerojet-blue bg-aerojet-blue text-white'
                    : 'border-slate-200 bg-white text-slate-400 hover:border-slate-300'
                }`}
                title="Select All"
                aria-label="Select all students"
              >
                <CheckSquare className="h-3.5 w-3.5" />
              </button>
              {STATUS_FILTERS.map((f) => {
                const count = f.key === 'all' ? initialCounts.all : initialCounts[f.key]
                return (
                  <button
                    key={f.key}
                    onClick={() => setFilter(f.key)}
                    className={`rounded-full border px-3 py-1 text-xs font-bold whitespace-nowrap transition-all ${
                      filter === f.key
                        ? 'border-aerojet-blue bg-aerojet-blue text-white'
                        : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300'
                    }`}
                  >
                    {f.label}
                    {count !== undefined && <span className="ml-1 opacity-70">({count})</span>}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Student Cards */}
          <div
            className="flex-1 overflow-y-auto py-2"
            style={{ scrollbarWidth: 'thin', scrollbarColor: 'rgba(0,0,0,0.06) transparent' }}
          >
            {loading ? (
              Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="animate-pulse p-4">
                  <div className="flex items-center gap-3">
                    <div className="h-4 w-4 rounded bg-slate-100" />
                    <div className="h-10 w-10 rounded-full bg-slate-100" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3 w-2/3 rounded bg-slate-100" />
                      <div className="h-2.5 w-1/2 rounded bg-slate-100" />
                    </div>
                  </div>
                </div>
              ))
            ) : students.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-4 py-16 text-center">
                <GraduationCap className="mb-2 h-10 w-10 text-slate-200" />
                <EmptyState compact title="No students found" />
              </div>
            ) : (
              paged.map((student) => {
                const fullName = student.profile
                  ? [
                      student.profile.firstName,
                      student.profile.middleName,
                      student.profile.lastName,
                    ]
                      .filter(Boolean)
                      .join(' ')
                  : student.email
                const initials = student.profile
                  ? `${student.profile.firstName[0]}${student.profile.lastName[0]}`
                  : student.email[0].toUpperCase()
                const isSelected = selected?.id === student.id
                const walletBal = Number(student.wallet?.availableBalance ?? 0)
                const statusStyle = STATUS_STYLE[student.status] ?? 'bg-slate-100 text-slate-500'

                return (
                  <div
                    key={student.id}
                    onClick={() => setSelected(student)}
                    className={`group relative mx-2 my-1 cursor-pointer rounded-xl border p-4 transition-all duration-150 ease-out ${
                      isSelected
                        ? 'border-aerojet-blue/30 bg-aerojet-blue/5 ring-aerojet-blue/20 shadow-sm ring-1'
                        : selectedIds.includes(student.id)
                          ? 'border-aerojet-blue/20 bg-aerojet-blue/5'
                          : 'hover:bg-accent dark:hover:bg-accent border-slate-100 bg-white hover:border-slate-200 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="mb-2 flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            setSelectedIds((prev) =>
                              prev.includes(student.id)
                                ? prev.filter((id) => id !== student.id)
                                : [...prev, student.id]
                            )
                          }}
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded transition-all ${
                            selectedIds.includes(student.id)
                              ? 'text-aerojet-blue'
                              : 'hover:text-aerojet-blue text-slate-300 opacity-0 group-hover:opacity-100'
                          }`}
                          aria-label={`Select ${fullName}`}
                        >
                          {selectedIds.includes(student.id) ? (
                            <CheckSquare className="h-4 w-4" />
                          ) : (
                            <Square className="h-4 w-4" />
                          )}
                        </button>

                        <div className="bg-aerojet-blue/10 text-aerojet-blue relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full text-xs font-black">
                          {student.profile?.profilePhotoUrl ? (
                            <Image
                              src={student.profile.profilePhotoUrl}
                              alt={fullName}
                              fill
                              sizes="40px"
                              className="object-cover"
                            />
                          ) : (
                            initials
                          )}
                        </div>
                        <div className="flex-1">
                          <p className="group-hover:text-aerojet-blue text-sm font-bold text-slate-800 transition-colors duration-150 dark:text-slate-200">
                            {fullName}
                          </p>
                          <p className="font-mono text-xs text-slate-400">
                            {student.studentProfile?.studentId ?? '—'}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-black uppercase ${statusStyle}`}
                      >
                        {student.status}
                      </span>
                    </div>
                    <div
                      className="mt-1 flex items-center justify-between text-xs"
                      style={{ marginLeft: '52px' }}
                    >
                      <span className="text-slate-400">
                        {student.studentProfile?.cohort ?? 'No cohort'}
                      </span>
                      <CurrencyDisplay
                        amount={walletBal}
                        baseCurrency={student.wallet?.currency || 'EUR'}
                        currency={viewCurrency}
                        showToggle={false}
                        clickToToggle={true}
                        onCurrencyChange={setViewCurrency}
                        size="sm"
                        amountClassName={`${walletBal >= 0 ? 'text-emerald-600!' : 'text-red-500!'}`}
                      />
                    </div>
                  </div>
                )
              })
            )}
          </div>

          {/* Footer */}
          {total > 0 && (
            <TablePagination
              page={page}
              perPage={perPage}
              total={total}
              onPageChange={setPage}
              onPerPageChange={setPerPage}
            />
          )}
        </div>

        {/* Right: Detail Panel */}
        <StudentDetailPanel
          student={selected}
          viewCurrency={viewCurrency}
          onCurrencyChange={setViewCurrency}
          onClose={() => setSelected(null)}
          onActionComplete={handleActionComplete}
        />
      </div>
    </div>
  )
}
