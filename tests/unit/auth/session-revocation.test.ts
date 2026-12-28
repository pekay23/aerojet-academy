import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  findUnique: vi.fn(),
  findFirst: vi.fn(),
  getServerSession: vi.fn(),
  update: vi.fn(),
}))

vi.mock('server-only', () => ({}))
vi.mock('next-auth', () => ({ getServerSession: mocks.getServerSession }))
vi.mock('@/lib/prisma/db-base', () => ({
  prismaBase: { user: { findUnique: mocks.findUnique, findFirst: mocks.findFirst, update: mocks.update } },
}))
vi.mock('@/lib/auth/helpers', () => ({ verifyPassword: vi.fn() }))
vi.mock('@/lib/audit/logger', () => ({ createAuditLog: vi.fn() }))

import { authOptions, getAuthSession } from '@/lib/auth/auth-options'

const jwt = authOptions.callbacks!.jwt!
const initialToken = () => ({ id: 'fixture-user', role: 'ADMIN', status: 'ACTIVE', issuedAt: Date.now() })

beforeEach(() => {
  vi.resetAllMocks()
})

describe('session revocation', () => {
  it.each([null, { status: 'SUSPENDED' }, { status: 'ARCHIVED' }, { status: 'DELETED' }, { status: 'DEACTIVATED' }])(
    'clears identity when the revalidated account is missing or inactive: %s',
    async (record) => {
      mocks.findUnique.mockResolvedValue(record)
      const token = await jwt({ token: initialToken() } as Parameters<typeof jwt>[0])
      expect(token).toMatchObject({ id: '', role: '', status: '' })
    }
  )

  it('refreshes active account permissions', async () => {
    mocks.findUnique.mockResolvedValue({ role: 'STUDENT', status: 'ACTIVE', mustChangePassword: false })
    const token = await jwt({ token: initialToken() } as Parameters<typeof jwt>[0])
    expect(token).toMatchObject({ id: 'fixture-user', role: 'STUDENT', status: 'ACTIVE' })
  })

  it.each(['SUSPENDED', 'ARCHIVED', 'DELETED', 'DEACTIVATED'])(
    'rejects an inactive session even when an identity is present: %s',
    async (status) => {
      mocks.getServerSession.mockResolvedValue({ user: { id: 'fixture-user', role: 'ADMIN', status } })
      expect(await getAuthSession()).toBeNull()
    }
  )

  it('rejects an identity cleared by the JWT callback', async () => {
    mocks.getServerSession.mockResolvedValue({ user: { id: '', role: '', status: '' } })
    expect(await getAuthSession()).toBeNull()
  })

  it('preserves an active session', async () => {
    const session = { user: { id: 'fixture-user', role: 'ADMIN', status: 'ACTIVE' } }
    mocks.getServerSession.mockResolvedValue(session)
    expect(await getAuthSession()).toEqual(session)
  })
})
