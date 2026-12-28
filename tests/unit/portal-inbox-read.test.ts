import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  session: vi.fn(),
  message: vi.fn(),
  notification: vi.fn(),
}))
vi.mock('@/lib/auth/helpers', () => ({ getAuthSession: mocks.session }))
vi.mock('@/lib/prisma/client', () => ({
  prismaUnfiltered: {
    message: { updateMany: mocks.message },
    notification: { updateMany: mocks.notification },
  },
}))
import { PATCH } from '@/app/api/portal-inbox/read/route'

const request = (body: unknown) =>
  new Request('https://example.test/api/portal-inbox/read', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

describe('portal inbox read receipts', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })
  it('rejects unauthenticated requests', async () => {
    mocks.session.mockResolvedValue(null)
    expect((await PATCH(request({ kind: 'messages', ids: ['a'] }))).status).toBe(401)
    expect(mocks.message).not.toHaveBeenCalled()
  })
  it('rejects malformed input', async () => {
    mocks.session.mockResolvedValue({ user: { id: 'user', role: 'EXAMINER' } })
    expect((await PATCH(request(null))).status).toBe(400)
    expect((await PATCH(request({ kind: 'messages', ids: [] }))).status).toBe(400)
  })
  it('scopes changes to the signed-in recipient', async () => {
    mocks.session.mockResolvedValue({ user: { id: 'owner', role: 'INSTRUCTOR' } })
    expect((await PATCH(request({ kind: 'messages', ids: ['a'] }))).status).toBe(200)
    expect(mocks.message).toHaveBeenCalledWith({
      where: { recipientId: 'owner', id: { in: ['a'] } },
      data: { isRead: true, readAt: expect.any(Date) },
    })
    expect(mocks.notification).not.toHaveBeenCalled()
  })
})
