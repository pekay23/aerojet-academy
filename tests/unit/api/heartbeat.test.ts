import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  limit: vi.fn(),
  update: vi.fn(),
}))
vi.mock('@/lib/auth/helpers', () => ({ requireAuth: mocks.auth }))
vi.mock('@/lib/security/rate-limit', () => ({ rateLimitAsync: mocks.limit }))
vi.mock('@/lib/prisma/heartbeat-client', () => ({ heartbeatPrisma: { user: { update: mocks.update } } }))
vi.mock('@/lib/api/response', () => ({
  withErrorHandler: (handler: unknown) => handler,
  apiSuccess: (data: unknown) => ({ status: 200, data }),
}))
import { POST } from '@/app/api/me/heartbeat/route'

describe('presence heartbeat', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.auth.mockResolvedValue({ id: 'fixture-user' })
    mocks.limit.mockResolvedValue({ allowed: true })
    mocks.update.mockResolvedValue({})
  })
  it('uses its own rate-limit namespace and updates only the authenticated user', async () => {
    await (POST as unknown as () => Promise<unknown>)()
    expect(mocks.limit).toHaveBeenCalledWith('heartbeat:user:fixture-user', 5, 60_000)
    expect(mocks.update).toHaveBeenCalledWith({
      where: { id: 'fixture-user' },
      data: { lastSeenAt: expect.any(Date) },
    })
  })
  it('does not write when the limit is reached', async () => {
    mocks.limit.mockResolvedValue({ allowed: false })
    expect(await (POST as unknown as () => Promise<unknown>)()).toMatchObject({ status: 200, data: { ok: true, skipped: true } })
    expect(mocks.update).not.toHaveBeenCalled()
  })
})
