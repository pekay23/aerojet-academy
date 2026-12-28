'use client'
import { requestInput } from '@/lib/ui/confirm-action'

import { confirmAction } from '@/lib/ui/confirm-action'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import {
  CheckCircle2,
  XCircle,
  FileText,
  Search,
  Filter,
  CheckSquare,
  Square,
  AlertCircle,
  Edit2,
  ChevronDown,
  BarChart3,
  Users,
  ClipboardList as _ClipboardList,
} from 'lucide-react'
import { useSort, SortHeader } from '@/lib/hooks/useSort'
import { EmptyState } from '@/components/shared/EmptyState'

interface ScoreData {
  compositeScore: number
  aptitudeScore: number
  aptitudePercentile: number | null
  profileScore: number
  referralScore: number
  experienceScore: number
  interviewScore: number | null
  interviewEvaluatorCount: number
  isAutoShortlist: boolean
  isAutoReject: boolean
  mathRawScore: number | null
  mathPercentile: number | null
  verbalRawScore: number | null
  verbalPercentile: number | null
  engineeringRawScore: number | null
  engineeringPercentile: number | null
  reasoningRawScore: number | null
  reasoningPercentile: number | null
}

interface ApplicationRow {
  id: string
  applicantName: string
  email: string
  programmeChoice: string
  intakeCycle: string
  cvUrl: string | null
  scores: ScoreData
  metadata: Record<string, unknown> | null
}

function PercentileBar({
  label,
  percentile,
  raw,
}: {
  label: string
  percentile: number | null
  raw?: string
}) {
  if (percentile == null) return null
  const color =
    percentile >= 75
      ? 'bg-green-500'
      : percentile >= 50
        ? 'bg-blue-500'
        : percentile >= 25
          ? 'bg-amber-500'
          : 'bg-red-500'
  const textColor =
    percentile >= 75
      ? 'text-green-700 dark:text-green-400'
      : percentile >= 50
        ? 'text-blue-700 dark:text-blue-400'
        : percentile >= 25
          ? 'text-amber-700 dark:text-amber-400'
          : 'text-red-700 dark:text-red-400'

  return (
    <div className="flex items-center gap-2">
      <span className="w-20 text-xs text-slate-500">{label}</span>
      <div className="relative h-2 flex-1 rounded-full bg-slate-200 dark:bg-slate-700">
        <div
          className={`absolute top-0 left-0 h-2 rounded-full ${color}`}
          style={{ width: `${Math.min(percentile, 100)}%` }}
        />
      </div>
      <span className={`w-10 text-right text-xs font-bold ${textColor}`}>
        P{Math.round(percentile)}
      </span>
      {raw && <span className="w-8 text-right text-xs text-slate-400">{raw}</span>}
    </div>
  )
}

function PercentileBadge({ value }: { value: number | null }) {
  if (value == null) return <span className="text-xs text-slate-400">--</span>
  const color =
    value >= 75
      ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
      : value >= 50
        ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
        : value >= 25
          ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
          : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${color}`}>
      P{Math.round(value)}
    </span>
  )
}

export default function ShortlistingTable({ data }: { data: ApplicationRow[] }) {
  const router = useRouter()
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [search, setSearch] = useState('')
  const [showFilters, setShowFilters] = useState(false)
  const [programme, setProgramme] = useState('')
  const programmes = Array.from(new Set(data.map(row => row.programmeChoice))).sort()
  const [processing, setProcessing] = useState(false)
  const [editingScoreId, setEditingScoreId] = useState<string | null>(null)
  const [tempScore, setTempScore] = useState<string>('')
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const query = search.trim().toLowerCase()
  const filteredData = data.filter(
    row => (!programme || row.programmeChoice === programme) &&
      [row.applicantName, row.email, row.programmeChoice].some(value => value.toLowerCase().includes(query))
  )

  const { items: sortedData, requestSort, sortConfig } = useSort(filteredData)
  const displayData = sortedData

  const toggleSelectAll = () => {
    if (selectedIds.size === displayData.length && displayData.length > 0) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(displayData.map((d) => d.id)))
    }
  }

  const toggleSelect = (id: string) => {
    const next = new Set(selectedIds)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setSelectedIds(next)
  }

  const handleAction = async (action: 'SHORTLIST' | 'REJECT', ids: string[]) => {
    if (ids.length === 0) return
    let reason = ''
    if (action === 'REJECT') {
      const input = await requestInput('Enter rejection reason (optional):')
      if (input === null) return
      reason = input
    }

    if (
      !(await confirmAction(
        `Are you sure you want to ${action.toLowerCase()} ${ids.length} candidate(s)?`
      ))
    )
      return

    setProcessing(true)
    try {
      const res = await fetch('/api/staff/admissions/shortlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ applicationIds: ids, action, reason }),
      })

      if (res.ok) {
        setSelectedIds(new Set())
        router.refresh()
      } else {
        const err = await res.json()
        toast.error(err.error || 'Failed to process applications')
      }
    } finally {
      setProcessing(false)
    }
  }

  const handleSaveScore = async (id: string) => {
    const score = parseInt(tempScore)
    if (isNaN(score) || score < 0 || score > 100) {
      toast.error('Score must be between 0 and 100')
      return
    }

    try {
      const res = await fetch(`/api/staff/admissions/shortlist/${id}/score`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ experienceScore: score }),
      })
      if (res.ok) {
        setEditingScoreId(null)
        router.refresh()
      }
    } catch (_e) {
      toast.error('Failed to load shortlist')
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 p-4 dark:border-slate-800">
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:gap-4">
          <div className="relative min-w-0 flex-1 sm:flex-none">
            <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search applicants..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setSelectedIds(new Set()) }}
              aria-label="Search applicants"
              className="w-full rounded-lg border border-slate-200 py-2 pr-4 pl-9 text-sm sm:w-64 dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <button type="button" aria-expanded={showFilters} aria-controls="shortlisting-filters"
            onClick={() => setShowFilters(!showFilters)}
            className="flex min-h-11 items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800">
            <Filter className="h-4 w-4" />
            Filter{programme ? ' (1)' : ''}
          </button>
        </div>

        {showFilters && (
          <div id="shortlisting-filters" className="w-full">
            <label className="flex flex-col gap-1 text-sm text-slate-600 dark:text-slate-300">
              Programme
              <select value={programme} onChange={event => {
                setProgramme(event.target.value)
                setSelectedIds(new Set())
              }} className="min-h-11 w-full max-w-sm rounded-lg border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-800">
                <option value="">All programmes</option>
                {programmes.map(value => <option key={value} value={value}>{value.replaceAll('_', ' ')}</option>)}
              </select>
            </label>
            {programme && <button type="button" className="min-h-11 text-sm underline"
              onClick={() => { setProgramme(''); setSelectedIds(new Set()) }}>Clear filter</button>}
          </div>
        )}

        {selectedIds.size > 0 && (
          <div className="animate-in fade-in slide-in-from-bottom-2 flex flex-wrap items-center gap-2">
            <span className="mr-2 text-sm font-medium text-slate-600 dark:text-slate-300">
              {selectedIds.size} selected
            </span>
            <button
              onClick={() => handleAction('REJECT', Array.from(selectedIds))}
              disabled={processing}
              className="flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-100 disabled:opacity-50 dark:border-red-900/50 dark:bg-red-900/20 dark:text-red-400"
            >
              <XCircle className="h-4 w-4" />
              Reject Selected
            </button>
            <button
              onClick={() => handleAction('SHORTLIST', Array.from(selectedIds))}
              disabled={processing}
              className="flex items-center gap-1.5 rounded-lg bg-green-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              Shortlist Selected
            </button>
          </div>
        )}
      </div>

      <div className="space-y-3 p-3 lg:hidden">
        {displayData.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex min-w-0 flex-1 items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
              Sort by
              <select
                className="min-w-0 flex-1 rounded-lg border border-slate-200 p-2 dark:border-slate-700 dark:bg-slate-800"
                value={sortConfig?.key ?? ''}
                onChange={(e) => {
                  if (e.target.value) requestSort(e.target.value)
                }}
              >
                <option value="" disabled>
                  Default
                </option>
                <option value="applicantName">Candidate</option>
                <option value="programmeChoice">Programme</option>
                <option value="scores.aptitudeScore">Aptitude</option>
                <option value="scores.aptitudePercentile">Percentile</option>
                <option value="scores.interviewScore">Interview</option>
                <option value="scores.experienceScore">Experience</option>
                <option value="scores.compositeScore">Composite</option>
              </select>
            </label>
            {sortConfig && (
              <button
                className="rounded-lg border px-3 py-2 text-sm"
                onClick={() => requestSort(sortConfig.key)}
                aria-label="Change sort order"
              >
                {sortConfig.order === 'asc' ? 'Ascending' : 'Descending'}
              </button>
            )}
          </div>
        )}
        {displayData.length === 0 ? (
          <EmptyState
            compact
            title={query || programme ? 'No matching applicants' : 'No applicants pending shortlisting'}
            description={
              query || programme
                ? 'Try a different candidate name, email or programme.'
                : 'Applicants will appear here when they are ready for shortlisting.'
            }
            action={
              query || programme ? (
                <button
                  type="button"
                  onClick={() => { setSearch(''); setProgramme(''); setSelectedIds(new Set()) }}
                  className="min-h-11 rounded-lg border px-4 text-sm"
                >
                  Clear filters
                </button>
              ) : undefined
            }
          />
        ) : (
          <>
            <label className="flex min-h-11 items-center gap-2 px-2 text-sm text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={selectedIds.size === displayData.length}
                onChange={toggleSelectAll}
              />
              Select all displayed candidates
            </label>
            {displayData.map((row) => (
              <article
                key={row.id}
                className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700"
              >
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    className="mt-1 h-5 w-5 shrink-0"
                    aria-label={`Select ${row.applicantName}`}
                    checked={selectedIds.has(row.id)}
                    onChange={() => toggleSelect(row.id)}
                  />
                  <div className="min-w-0 flex-1">
                    <h2 className="font-bold [overflow-wrap:anywhere] text-slate-900 dark:text-white">
                      {row.applicantName}
                    </h2>
                    <p className="text-xs [overflow-wrap:anywhere] text-slate-500">{row.email}</p>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                      {row.programmeChoice} · {row.intakeCycle}
                    </p>
                  </div>
                </div>
                <dl className="grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3 text-sm dark:bg-slate-800">
                  <div>
                    <dt className="text-xs text-slate-500">Aptitude</dt>
                    <dd className="font-semibold">{row.scores.aptitudeScore}%</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Percentile</dt>
                    <dd>
                      <PercentileBadge value={row.scores.aptitudePercentile} />
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Interview</dt>
                    <dd>{row.scores.interviewScore ?? '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Composite</dt>
                    <dd className="text-aerojet-blue dark:text-aerojet-sky font-bold">
                      {row.scores.compositeScore}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Experience</dt>
                    <dd>{row.scores.experienceScore}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Status</dt>
                    <dd>
                      {row.scores.isAutoShortlist
                        ? 'Recommended'
                        : row.scores.isAutoReject
                          ? 'Flagged'
                          : 'Neutral'}
                    </dd>
                  </div>
                </dl>
                {expandedId === row.id && (
                  <div className="space-y-2">
                    <PercentileBar label="Math" percentile={row.scores.mathPercentile} />
                    <PercentileBar label="Verbal" percentile={row.scores.verbalPercentile} />
                    <PercentileBar
                      label="Engineering"
                      percentile={row.scores.engineeringPercentile}
                    />
                    <PercentileBar label="Reasoning" percentile={row.scores.reasoningPercentile} />
                  </div>
                )}
                {editingScoreId === row.id && (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      aria-label="Experience score"
                      type="number"
                      min={0}
                      max={100}
                      value={tempScore}
                      onChange={(e) => setTempScore(e.target.value)}
                      className="w-20 rounded border px-2 py-2 dark:bg-slate-800"
                    />
                    <button onClick={() => handleSaveScore(row.id)}>Save</button>
                    <button onClick={() => setEditingScoreId(null)}>Cancel</button>
                  </div>
                )}
                <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3 dark:border-slate-700">
                  <button
                    className="rounded-lg border px-3 py-2 text-sm"
                    onClick={() => setExpandedId(expandedId === row.id ? null : row.id)}
                    aria-expanded={expandedId === row.id}
                  >
                    Details
                  </button>
                  {row.cvUrl && (
                    <a
                      className="rounded-lg border px-3 py-2 text-sm"
                      href={row.cvUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      CV
                    </a>
                  )}
                  <button
                    className="rounded-lg border px-3 py-2 text-sm"
                    onClick={() => {
                      setTempScore(String(row.scores.experienceScore))
                      setEditingScoreId(row.id)
                    }}
                  >
                    Edit score
                  </button>
                  <button
                    className="rounded-lg border px-3 py-2 text-sm text-red-600"
                    disabled={processing}
                    onClick={() => handleAction('REJECT', [row.id])}
                  >
                    Reject
                  </button>
                  <button
                    className="rounded-lg bg-green-600 px-3 py-2 text-sm text-white"
                    disabled={processing}
                    onClick={() => handleAction('SHORTLIST', [row.id])}
                  >
                    Shortlist
                  </button>
                </div>
              </article>
            ))}
          </>
        )}
      </div>
      {/* Table */}
      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-slate-500 dark:bg-slate-800/50 dark:text-slate-400">
            <tr>
              <th className="px-4 py-3 font-medium">
                <button onClick={toggleSelectAll} className="text-slate-400 hover:text-slate-600">
                  {selectedIds.size === displayData.length && displayData.length > 0 ? (
                    <CheckSquare className="text-aerojet-blue h-5 w-5" />
                  ) : (
                    <Square className="h-5 w-5" />
                  )}
                </button>
              </th>
              <SortHeader
                label="Candidate"
                sortKey="applicantName"
                currentSort={sortConfig}
                onSort={requestSort}
                className="px-4 py-3 font-medium"
              />
              <SortHeader
                label="Programme"
                sortKey="programmeChoice"
                currentSort={sortConfig}
                onSort={requestSort}
                className="px-4 py-3 font-medium"
              />
              <SortHeader
                label="Aptitude"
                sortKey="scores.aptitudeScore"
                currentSort={sortConfig}
                onSort={requestSort}
                className="px-4 py-3 font-medium"
                align="right"
              />
              <SortHeader
                label="Percentile"
                sortKey="scores.aptitudePercentile"
                currentSort={sortConfig}
                onSort={requestSort}
                className="px-4 py-3 font-medium"
                align="right"
              />
              <SortHeader
                label="Interview"
                sortKey="scores.interviewScore"
                currentSort={sortConfig}
                onSort={requestSort}
                className="px-4 py-3 font-medium"
                align="right"
              />
              <SortHeader
                label="Exp."
                sortKey="scores.experienceScore"
                currentSort={sortConfig}
                onSort={requestSort}
                className="px-4 py-3 font-medium"
                align="right"
              />
              <SortHeader
                label="Composite"
                sortKey="scores.compositeScore"
                currentSort={sortConfig}
                onSort={requestSort}
                className="px-4 py-3 font-medium"
                align="right"
              />
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {displayData.length === 0 ? (
              <tr>
                <td colSpan={10} className="py-8 text-center text-slate-500">
                  <EmptyState
                    compact
                    title={query || programme ? 'No matching applicants' : 'No applicants pending shortlisting'}
                    description={
                      query || programme
                        ? 'Try a different candidate name, email or programme.'
                        : 'Applicants will appear here when they are ready for shortlisting.'
                    }
                    action={
                      query || programme ? (
                        <button
                          type="button"
                          onClick={() => { setSearch(''); setProgramme(''); setSelectedIds(new Set()) }}
                          className="min-h-11 rounded-lg border px-4 text-sm"
                        >
                          Clear filters
                        </button>
                      ) : undefined
                    }
                  />
                </td>
              </tr>
            ) : (
              displayData.map((row) => {
                const isExpanded = expandedId === row.id
                return (
                  <tr key={row.id} className="group">
                    <td className="px-4 py-4 align-top">
                      <button onClick={() => toggleSelect(row.id)} className="text-slate-400">
                        {selectedIds.has(row.id) ? (
                          <CheckSquare className="text-aerojet-blue h-5 w-5" />
                        ) : (
                          <Square className="h-5 w-5" />
                        )}
                      </button>
                    </td>
                    <td className="px-4 py-4 align-top">
                      <div className="font-medium text-slate-900 dark:text-white">
                        {row.applicantName}
                      </div>
                      <div className="text-xs text-slate-500">{row.email}</div>
                      <div className="mt-1 flex gap-2">
                        {row.cvUrl && (
                          <a
                            href={row.cvUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-aerojet-blue flex items-center gap-1 text-xs font-medium hover:underline"
                          >
                            <FileText className="h-3 w-3" /> CV
                          </a>
                        )}
                        <button
                          onClick={() => setExpandedId(isExpanded ? null : row.id)}
                          className="flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                        >
                          <BarChart3 className="h-3 w-3" />
                          {isExpanded ? 'Hide' : 'Detail'}
                          <ChevronDown
                            className={`h-3 w-3 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                          />
                        </button>
                      </div>

                      {/* Expanded sub-score breakdown */}
                      {isExpanded && (
                        <div className="mt-3 w-72 space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/50">
                          <p className="mb-2 text-xs font-bold text-slate-600 dark:text-slate-300">
                            Aptitude Sub-Scores (Criteria-Style)
                          </p>
                          <PercentileBar
                            label="Math"
                            percentile={row.scores.mathPercentile}
                            raw={
                              row.scores.mathRawScore != null
                                ? String(row.scores.mathRawScore)
                                : undefined
                            }
                          />
                          <PercentileBar
                            label="Verbal"
                            percentile={row.scores.verbalPercentile}
                            raw={
                              row.scores.verbalRawScore != null
                                ? String(row.scores.verbalRawScore)
                                : undefined
                            }
                          />
                          <PercentileBar
                            label="Engineering"
                            percentile={row.scores.engineeringPercentile}
                            raw={
                              row.scores.engineeringRawScore != null
                                ? String(row.scores.engineeringRawScore)
                                : undefined
                            }
                          />
                          <PercentileBar
                            label="Reasoning"
                            percentile={row.scores.reasoningPercentile}
                            raw={
                              row.scores.reasoningRawScore != null
                                ? String(row.scores.reasoningRawScore)
                                : undefined
                            }
                          />
                          {row.scores.interviewScore != null && (
                            <div className="mt-2 border-t border-slate-200 pt-2 dark:border-slate-700">
                              <div className="flex items-center gap-2 text-xs">
                                <Users className="h-3 w-3 text-purple-500" />
                                <span className="text-slate-500">Interview Avg:</span>
                                <span className="font-bold text-purple-700 dark:text-purple-400">
                                  {row.scores.interviewScore}/100
                                </span>
                                <span className="text-slate-400">
                                  ({row.scores.interviewEvaluatorCount} evaluator
                                  {row.scores.interviewEvaluatorCount !== 1 ? 's' : ''})
                                </span>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-4 align-top">
                      <div className="text-slate-600 dark:text-slate-300">
                        {row.programmeChoice}
                      </div>
                      <div className="text-xs text-slate-500">{row.intakeCycle}</div>
                    </td>
                    <td className="px-4 py-4 align-top">
                      <div className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {row.scores.aptitudeScore}%
                      </div>
                    </td>
                    <td className="px-4 py-4 align-top">
                      <PercentileBadge value={row.scores.aptitudePercentile} />
                    </td>
                    <td className="px-4 py-4 align-top">
                      {row.scores.interviewScore != null ? (
                        <div className="flex items-center gap-1">
                          <span className="text-sm font-bold text-purple-700 dark:text-purple-400">
                            {row.scores.interviewScore}
                          </span>
                          <span className="text-xs text-slate-400">
                            /{row.scores.interviewEvaluatorCount}
                          </span>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">--</span>
                      )}
                    </td>
                    <td className="px-4 py-4 align-top">
                      {editingScoreId === row.id ? (
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            className="w-16 rounded border px-2 py-1 text-xs dark:bg-slate-800"
                            value={tempScore}
                            onChange={(e) => setTempScore(e.target.value)}
                          />
                          <button
                            onClick={() => handleSaveScore(row.id)}
                            className="text-xs font-bold text-green-600"
                          >
                            Save
                          </button>
                          <button
                            onClick={() => setEditingScoreId(null)}
                            className="text-xs text-slate-500"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="group/edit flex items-center gap-2">
                          <span className="font-medium">{row.scores.experienceScore}</span>
                          <button
                            onClick={() => {
                              setTempScore(String(row.scores.experienceScore))
                              setEditingScoreId(row.id)
                            }}
                            className="hover:text-aerojet-blue hidden text-slate-400 group-hover/edit:block"
                          >
                            <Edit2 className="h-3 w-3" />
                          </button>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-4 align-top">
                      <div className="text-aerojet-blue dark:text-aerojet-sky text-lg font-black">
                        {row.scores.compositeScore}
                      </div>
                    </td>
                    <td className="px-4 py-4 align-top">
                      {row.scores.isAutoShortlist ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-green-50 px-2 py-1 text-xs font-semibold text-green-700 dark:bg-green-900/30 dark:text-green-400">
                          <CheckCircle2 className="h-3 w-3" />
                          Recommended
                        </span>
                      ) : row.scores.isAutoReject ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-1 text-xs font-semibold text-red-700 dark:bg-red-900/30 dark:text-red-400">
                          <AlertCircle className="h-3 w-3" />
                          Flagged
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">Neutral</span>
                      )}
                    </td>
                    <td className="px-4 py-4 text-right align-top">
                      <div className="flex items-center justify-end gap-2 opacity-0 transition-opacity group-hover:opacity-100">
                        <button
                          onClick={() => handleAction('REJECT', [row.id])}
                          disabled={processing}
                          className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-50 dark:hover:bg-red-900/20 dark:hover:text-red-400"
                          title="Reject"
                        >
                          <XCircle className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleAction('SHORTLIST', [row.id])}
                          disabled={processing}
                          className="rounded-lg p-2 text-slate-400 hover:bg-green-50 hover:text-green-600 disabled:opacity-50 dark:hover:bg-green-900/20 dark:hover:text-green-400"
                          title="Shortlist"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
