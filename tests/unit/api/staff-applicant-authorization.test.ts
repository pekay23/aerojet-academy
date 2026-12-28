import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const mocks = vi.hoisted(() => ({
  session: vi.fn(),
  permission: vi.fn(),
  findUser: vi.fn(),
  updateUser: vi.fn(),
  payments: vi.fn(),
  students: vi.fn(),
  userCount: vi.fn(),
  applicants: vi.fn(),
  counts: vi.fn(),
  finance: vi.fn(),
}))

vi.mock('@/lib/auth/auth-options', () => ({ getAuthSession: mocks.session }))
vi.mock('@/lib/auth/permission-registry', () => ({ userHasPermission: mocks.permission }))
vi.mock('@/lib/instructor/profile', () => ({ getInstructorProfileByUserId: vi.fn() }))
vi.mock('@/lib/prisma/client', () => ({
  default: {},
  prismaUnfiltered: {
    user: {
      findUnique: mocks.findUser,
      update: mocks.updateUser,
      findMany: mocks.students,
      count: mocks.userCount,
    },
    payment: { findMany: mocks.payments, count: mocks.payments, updateMany: vi.fn() },
    application: { findMany: mocks.applicants },
    $queryRaw: mocks.counts,
  },
}))
vi.mock('@/lib/auth/helpers', () => ({
  getAuthSession: mocks.session,
  hashPassword: vi.fn(),
  generateToken: vi.fn(),
  generateTempPassword: vi.fn(),
  generateAcademyEmail: vi.fn(),
}))
vi.mock('@/lib/email/service', () => ({ sendActivationEmail: vi.fn() }))
vi.mock('@/lib/audit/logger', () => ({ createAuditLog: vi.fn() }))
vi.mock('@/lib/admissions/state-machine', () => ({ transitionApplication: vi.fn() }))
vi.mock('@/lib/finance/overview', () => ({ getFinanceOverviewData: mocks.finance }))
vi.mock('next/cache', () => ({ unstable_cache: (fn: unknown) => fn }))

import { canManageAccount } from '@/lib/auth/permissions'
import { POST as approve } from '@/app/api/staff/applicants/[id]/approve/route'
import { POST as reject } from '@/app/api/staff/applicants/[id]/reject/route'
import { GET as applicants } from '@/app/api/staff/applicants/route'
import { GET as students } from '@/app/api/staff/students/route'
import { GET as payments } from '@/app/api/staff/payments/route'
import { GET as counts } from '@/app/api/staff/users/counts/route'
import { GET as finance } from '@/app/api/staff/finance/overview/route'

const request = () =>
  new NextRequest('https://example.test/api/staff/test', {
    method: 'POST',
    body: JSON.stringify({ reason: 'Synthetic test' }),
  })
const context = () => ({ params: Promise.resolve({ id: 'fixture' }) })
const handlers = {
  approve: () => approve(request(), context()),
  reject: () => reject(request(), context()),
  applicants: () => applicants(request()),
  students: () => students(request()),
  payments: () => payments(request()),
  counts: () => counts(request()),
  finance: () => finance(request()),
}

describe('staff API authorization', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.permission.mockResolvedValue(false)
  })

  for (const [name, handler] of Object.entries(handlers)) {
    it(name + ' rejects anonymous requests', async () => {
      mocks.session.mockResolvedValue(null)
      expect((await handler()).status).toBe(401)
      expect(mocks.findUser).not.toHaveBeenCalled()
      expect(mocks.updateUser).not.toHaveBeenCalled()
      expect(mocks.finance).not.toHaveBeenCalled()
    })
    for (const role of [
      'STUDENT',
      'APPLICANT',
      'INSTRUCTOR',
      'EXAMINER',
      ...(['applicants', 'students', 'counts', 'payments'].includes(name) ? [] : ['STAFF']),
    ]) {
      it(name + ' rejects ' + role + ' without the required grant', async () => {
        mocks.session.mockResolvedValue({ user: { id: 'actor', role } })
        expect((await handler()).status).toBe(403)
        expect(mocks.findUser).not.toHaveBeenCalled()
        expect(mocks.updateUser).not.toHaveBeenCalled()
        expect(mocks.finance).not.toHaveBeenCalled()
      })
    }
  }

  it('allows staff to read user summaries without a management grant', async () => {
    mocks.session.mockResolvedValue({ user: { id: 'actor', role: 'STAFF' } })
    mocks.counts.mockResolvedValue([{ total: 0 }])
    expect((await counts(request())).status).toBe(200)
    expect(mocks.permission).not.toHaveBeenCalled()
  })

  it('allows an authorized payment reviewer to reach applicant validation', async () => {
    mocks.session.mockResolvedValue({ user: { id: 'actor', role: 'STAFF' } })
    mocks.permission.mockResolvedValue(true)
    mocks.findUser.mockResolvedValue(null)
    expect((await approve(request(), context())).status).toBe(404)
    expect((await reject(request(), context())).status).toBe(404)
    expect(mocks.permission).toHaveBeenCalledWith('actor', 'STAFF', 'APPROVE_PAYMENTS')
  })

  it('never archives a non-applicant through the rejection endpoint', async () => {
    mocks.session.mockResolvedValue({ user: { id: 'actor', role: 'ADMIN' } })
    mocks.findUser.mockResolvedValue({ id: 'target', role: 'STUDENT' })
    expect((await reject(request(), context())).status).toBe(400)
    expect(mocks.updateUser).not.toHaveBeenCalled()
  })
})

describe('account administration hierarchy', () => {
  it('only permits management of lower-ranked known accounts', () => {
    expect(canManageAccount('STAFF', 'STUDENT')).toBe(true)
    expect(canManageAccount('ADMIN', 'STAFF')).toBe(true)
    expect(canManageAccount('STAFF', 'ADMIN')).toBe(false)
    expect(canManageAccount('ADMIN', 'ADMIN')).toBe(false)
    expect(canManageAccount('ADMIN', 'SUPER_ADMIN')).toBe(false)
    expect(canManageAccount('EXAMINER', 'STUDENT')).toBe(false)
    expect(canManageAccount('SUPER_ADMIN', 'UNKNOWN')).toBe(false)
  })
})
