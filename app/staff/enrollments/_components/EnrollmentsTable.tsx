'use client'

import { useState } from 'react'
import { useRouter, useSearchParams, usePathname } from 'next/navigation'
import { CheckSquare, Square, CheckCircle2, XCircle, Trash2 } from 'lucide-react'
import { bulkUpdateEnrollmentStatus, bulkDeleteEnrollments } from '../../actions'
import { toast } from 'sonner'

import TablePagination from '../../_components/TablePagination'
import BulkActionsDropdown from '../../_components/BulkActionsDropdown'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { format } from 'date-fns'
import { EnrollmentStatus } from '@/types/enums'
import { SortableTh } from '@/components/ui/sortable-th'

export type EnrollmentWithDetails = {
  id: string
  status: string
  amountPaid: number | null
  enrolledAt: Date | string
  createdAt: Date | string
  updatedAt: Date | string
  user: {
    id: string
    email: string
    registrationFee: number
    profile: {
      firstName: string
      middleName: string | null
      lastName: string
    } | null
  }
  course: {
    id: string
    code: string | null
    name: string
    price: number
  }
}

interface EnrollmentsTableProps {
  enrollments: EnrollmentWithDetails[]
  total: number
}

export default function EnrollmentsTable({ enrollments, total }: EnrollmentsTableProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const pathname = usePathname()
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1)
  const perPage = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '25', 10) || 25))

  const getStatusColor = (status: string) => {
    switch (status) {
      case EnrollmentStatus.APPROVED:
      case EnrollmentStatus.ACTIVE:
      case EnrollmentStatus.GRADUATED:
      case EnrollmentStatus.ENROLLED:
        return 'bg-emerald-100 text-emerald-700 hover:bg-emerald-100'
      case EnrollmentStatus.DEFERRED:
        return 'bg-amber-100 text-amber-700 hover:bg-amber-100'
      case 'REJECTED': // Note: REJECTED not in EnrollmentStatus enum, using literal or checking schema
      case EnrollmentStatus.WITHDRAWN:
      case 'CANCELLED': // Note: CANCELLED not in EnrollmentStatus enum, using literal or checking schema
      case EnrollmentStatus.SUSPENDED:
      case EnrollmentStatus.EXPELLED:
        return 'bg-red-100 text-red-700 hover:bg-red-100'
      default:
        return 'bg-slate-100 text-slate-700 hover:bg-slate-100'
    }
  }

  const toggleAll = () => {
    if (selectedIds.length === enrollments.length && enrollments.length > 0) {
      setSelectedIds([])
    } else {
      setSelectedIds(enrollments.map((e) => e.id))
    }
  }

  const toggleOne = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]))
  }

  return (
    <div className="relative">
      <div className="mb-3 flex items-center justify-end">
        <BulkActionsDropdown
          selectedIds={selectedIds}
          onClear={() => setSelectedIds([])}
          actions={[
            {
              label: 'Approve',
              icon: CheckCircle2,
              variant: 'success',
              confirmTitle: 'Approve Enrollments',
              confirmMessage: `Are you sure you want to approve ${selectedIds.length} selected enrollments?`,
              onClick: async (ids) => {
                const res = await bulkUpdateEnrollmentStatus(ids, EnrollmentStatus.APPROVED)
                if (res.success) {
                  toast.success(`Approved ${ids.length} enrollments`)
                  router.refresh()
                } else toast.error(res.error)
              },
            },
            {
              label: 'Cancel',
              icon: XCircle,
              variant: 'warning',
              confirmTitle: 'Cancel Enrollments',
              confirmMessage: `Are you sure you want to cancel ${selectedIds.length} selected enrollments?`,
              onClick: async (ids) => {
                const res = await bulkUpdateEnrollmentStatus(ids, EnrollmentStatus.WITHDRAWN)
                if (res.success) {
                  toast.success(`Cancelled ${ids.length} enrollments`)
                  router.refresh()
                } else toast.error(res.error)
              },
            },
            {
              label: 'Delete',
              icon: Trash2,
              variant: 'danger',
              confirmTitle: 'Delete Enrollments',
              confirmMessage: `Are you sure you want to delete ${selectedIds.length} selected enrollments?`,
              onClick: async (ids) => {
                const res = await bulkDeleteEnrollments(ids)
                if (res.success) {
                  toast.success(`Deleted ${ids.length} enrollments`)
                  router.refresh()
                } else toast.error(res.error)
              },
            },
          ]}
        />
      </div>
      <div className="rounded-md border bg-white shadow-sm dark:bg-slate-900">
        <Table data-responsive-table="cards">
          <TableHeader>
            <TableRow>
              <TableHead className="w-12 px-6">
                <button
                  id="select-all-enrollments"
                  name="select-all-enrollments"
                  role="checkbox"
                  aria-checked={selectedIds.length === enrollments.length && enrollments.length > 0}
                  aria-label="Select all enrollments on this page"
                  onClick={toggleAll}
                  className="hover:text-aerojet-blue text-slate-400 transition-colors"
                >
                  {selectedIds.length === enrollments.length && enrollments.length > 0 ? (
                    <CheckSquare className="text-aerojet-blue h-4 w-4" />
                  ) : (
                    <Square className="h-4 w-4" />
                  )}
                </button>
              </TableHead>
              <SortableTh sortKey="student" label="Student" />
              <SortableTh sortKey="course" label="Course" />
              <SortableTh sortKey="status" label="Status" />
              <SortableTh sortKey="enrolledAt" label="Enrolled Date" />
              <SortableTh sortKey="amount" label="Amount Paid" align="right" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {enrollments.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="h-24 text-center text-slate-500 dark:text-slate-400"
                >
                  No enrollments found.
                </TableCell>
              </TableRow>
            ) : (
              enrollments.map((enrollment) => (
                <TableRow
                  key={enrollment.id}
                  className={selectedIds.includes(enrollment.id) ? 'bg-aerojet-blue/5' : ''}
                >
                  <TableCell data-cell-label="Select" className="px-6">
                    <button
                      id={`select-enrollment-${enrollment.id}`}
                      name={`select-enrollment-${enrollment.id}`}
                      role="checkbox"
                      aria-checked={selectedIds.includes(enrollment.id)}
                      aria-label={`Select enrollment for ${enrollment.user.email}`}
                      onClick={() => toggleOne(enrollment.id)}
                      className="hover:text-aerojet-blue text-slate-300 transition-colors"
                    >
                      {selectedIds.includes(enrollment.id) ? (
                        <CheckSquare className="text-aerojet-blue h-4 w-4" />
                      ) : (
                        <Square className="h-4 w-4" />
                      )}
                    </button>
                  </TableCell>
                  <TableCell data-cell-label="Student">
                    <div className="flex flex-col text-sm">
                      <span className="text-aerojet-blue font-bold dark:text-white">
                        {enrollment.user.profile
                          ? [
                              enrollment.user.profile.firstName,
                              enrollment.user.profile.middleName,
                              enrollment.user.profile.lastName,
                            ]
                              .filter(Boolean)
                              .join(' ')
                          : 'Unknown'}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {enrollment.user.email}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell data-cell-label="Course">
                    <div className="flex flex-col text-sm">
                      <span className="font-bold text-slate-700 dark:text-slate-200">
                        {enrollment.course.name}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {enrollment.course.code || 'No Code'}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell data-cell-label="Status">
                    <Badge className={getStatusColor(enrollment.status)} variant="secondary">
                      {enrollment.status}
                    </Badge>
                  </TableCell>
                  <TableCell data-cell-label="Enrolled Date" className="text-sm">
                    {format(new Date(enrollment.enrolledAt), 'MMM d, yyyy')}
                  </TableCell>
                  <TableCell
                    data-cell-label="Amount Paid"
                    className="text-sm font-bold text-slate-700 dark:text-slate-200"
                  >
                    {enrollment.amountPaid !== null && enrollment.amountPaid !== undefined
                      ? `€${Number(enrollment.amountPaid).toFixed(2)}`
                      : '€0.00'}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        <TablePagination
          page={page}
          perPage={perPage}
          total={total}
          onPageChange={(newPage) => {
            const params = new URLSearchParams(searchParams.toString())
            params.set('page', String(newPage))
            params.set('limit', String(perPage))
            router.replace(`${pathname}?${params.toString()}`)
          }}
          onPerPageChange={(newPerPage) => {
            const params = new URLSearchParams(searchParams.toString())
            params.set('page', '1')
            params.set('limit', String(newPerPage))
            router.replace(`${pathname}?${params.toString()}`)
          }}
        />
      </div>
    </div>
  )
}
