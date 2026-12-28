'use client'

import { useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { format } from 'date-fns'
import { CheckSquare, Square, CheckCircle2, XCircle, ExternalLink } from 'lucide-react'
import { bulkUpdatePaymentStatus } from '../actions/index'
import { toast } from 'sonner'
import Link from 'next/link'
import { PaymentStatus } from '@/types/enums'

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import TablePagination from './TablePagination'
import BulkActionsDropdown from './BulkActionsDropdown'
import { useSort, SortHeader } from '@/lib/hooks/useSort'

interface PendingTopup {
  id: string
  amount: number | string
  currency: string
  paymentCurrency: string | null
  originalAmount: number | string | null
  createdAt: string | Date
  proofUrl: string | null
  user: {
    email: string
    profile: { firstName: string; lastName: string } | null
  }
}

interface PendingTopupsTableProps {
  requests: PendingTopup[]
}

export default function PendingTopupsTable({ requests }: PendingTopupsTableProps) {
  const router = useRouter()
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(25)

  const sortableRequests = useMemo(
    () =>
      requests.map((r) => ({
        ...r,
        _studentSort: r.user.profile
          ? `${r.user.profile.lastName ?? ''} ${r.user.profile.firstName ?? ''}`.toLowerCase()
          : r.user.email.toLowerCase(),
      })),
    [requests]
  )
  const { items: sortedRequests, requestSort, sortConfig } = useSort(sortableRequests)

  const total = sortedRequests.length
  const paged = sortedRequests.slice((page - 1) * perPage, page * perPage)

  const toggleAll = () => {
    if (selectedIds.length === paged.length && paged.length > 0) {
      setSelectedIds([])
    } else {
      setSelectedIds(paged.map((r) => r.id))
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
              confirmTitle: 'Approve Top-ups',
              confirmMessage: `Are you sure you want to approve ${selectedIds.length} selected top-up requests?`,
              onClick: async (ids) => {
                const res = await bulkUpdatePaymentStatus(ids, PaymentStatus.APPROVED)
                if (res.success) {
                  toast.success(`Approved ${ids.length} top-ups`)
                  router.refresh()
                } else toast.error(res.error)
              },
            },
            {
              label: 'Reject',
              icon: XCircle,
              variant: 'danger',
              confirmTitle: 'Reject Top-ups',
              confirmMessage: `Are you sure you want to reject ${selectedIds.length} selected top-up requests?`,
              onClick: async (ids) => {
                const res = await bulkUpdatePaymentStatus(ids, PaymentStatus.REJECTED)
                if (res.success) {
                  toast.success(`Rejected ${ids.length} top-ups`)
                  router.refresh()
                } else toast.error(res.error)
              },
            },
          ]}
        />
      </div>
      <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <Table data-responsive-table="cards">
          <TableHeader className="bg-slate-50 dark:bg-slate-800/50">
            <TableRow>
              <TableHead className="w-12 px-6">
                <button
                  onClick={toggleAll}
                  className="hover:text-aerojet-blue text-slate-400 transition-colors"
                >
                  {selectedIds.length === paged.length && paged.length > 0 ? (
                    <CheckSquare className="text-aerojet-blue h-4 w-4" />
                  ) : (
                    <Square className="h-4 w-4" />
                  )}
                </button>
              </TableHead>
              <TableHead>Select</TableHead>
              <SortHeader
                label="Student"
                sortKey="_studentSort"
                currentSort={sortConfig}
                onSort={requestSort}
                className="px-6"
              />
              <SortHeader
                label="Amount"
                sortKey="amount"
                currentSort={sortConfig}
                onSort={requestSort}
                className="px-6"
              />
              <TableHead>Proof</TableHead>
              <SortHeader
                label="Requested"
                sortKey="createdAt"
                currentSort={sortConfig}
                onSort={requestSort}
                className="px-6"
              />
            </TableRow>
          </TableHeader>
          <TableBody>
            {paged.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="h-32 text-center text-slate-500">
                  No pending top-up requests.
                </TableCell>
              </TableRow>
            ) : (
              paged.map((req) => {
                const userName = req.user.profile
                  ? `${req.user.profile.firstName} ${req.user.profile.lastName}`
                  : req.user.email

                return (
                  <TableRow
                    key={req.id}
                    className={selectedIds.includes(req.id) ? 'bg-aerojet-blue/5' : ''}
                  >
                    <TableCell data-cell-label="Select" className="px-6">
                      <button
                        onClick={() => toggleOne(req.id)}
                        className="hover:text-aerojet-blue text-slate-300 transition-colors"
                      >
                        {selectedIds.includes(req.id) ? (
                          <CheckSquare className="text-aerojet-blue h-4 w-4" />
                        ) : (
                          <Square className="h-4 w-4" />
                        )}
                      </button>
                    </TableCell>
                    <TableCell data-cell-label="Student">
                      <div className="flex flex-col">
                        <span className="font-bold text-slate-900 dark:text-slate-100">
                          {userName}
                        </span>
                        <span className="text-xs text-slate-500">{req.user.email}</span>
                      </div>
                    </TableCell>
                    <TableCell data-cell-label="Amount">
                      <div className="flex flex-col">
                        <span className="font-bold text-slate-900 dark:text-slate-100">
                          {req.currency} {Number(req.amount).toFixed(2)}
                        </span>
                        {req.paymentCurrency && req.paymentCurrency !== req.currency && (
                          <span className="text-[10px] font-medium text-slate-400">
                            (Original: {req.paymentCurrency}{' '}
                            {Number(req.originalAmount || 0).toFixed(2)})
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell data-cell-label="Proof">
                      {req.proofUrl ? (
                        <Link
                          href={req.proofUrl}
                          target="_blank"
                          className="flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-800 dark:text-blue-400"
                        >
                          View Receipt <ExternalLink className="h-3 w-3" />
                        </Link>
                      ) : (
                        <span className="text-xs text-slate-400">No proof</span>
                      )}
                    </TableCell>
                    <TableCell data-cell-label="Requested" className="text-xs text-slate-500">
                      {format(new Date(req.createdAt), 'MMM d, yyyy HH:mm')}
                    </TableCell>
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>
        <TablePagination
          page={page}
          perPage={perPage}
          total={total}
          onPageChange={setPage}
          onPerPageChange={setPerPage}
        />
      </div>
    </div>
  )
}
