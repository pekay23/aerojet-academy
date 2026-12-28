import { beforeEach, describe, expect, it, vi } from 'vitest'

const findFirst = vi.hoisted(() => vi.fn())
vi.mock('server-only', () => ({}))
vi.mock('@/lib/prisma/client', () => ({
  prismaUnfiltered: { message: { findFirst } },
}))

import { resolveReplyTarget } from '@/lib/messages/reply-target'

const conversation = { senderId: 'sender', recipientId: 'recipient', subject: 'Re: Flight training' }

beforeEach(() => findFirst.mockReset())

describe('reply target validation', () => {
  it('allows a new message without a target', async () => {
    expect(await resolveReplyTarget(conversation)).toEqual({ ok: true })
    expect(findFirst).not.toHaveBeenCalled()
  })

  it('checks both participant directions and normalized subject', async () => {
    findFirst.mockResolvedValue({ subject: 'flight training' })
    expect(await resolveReplyTarget({ ...conversation, replyToId: 'message-1' }))
      .toEqual({ ok: true, replyToId: 'message-1' })
    expect(findFirst).toHaveBeenCalledWith({
      where: {
        id: 'message-1',
        OR: [
          { senderId: 'sender', recipientId: 'recipient' },
          { senderId: 'recipient', recipientId: 'sender' },
        ],
      },
      select: { subject: true },
    })
  })

  it('rejects missing, unrelated, or malformed targets', async () => {
    findFirst.mockResolvedValue(null)
    expect(await resolveReplyTarget({ ...conversation, replyToId: 'missing' })).toEqual({ ok: false })
    findFirst.mockResolvedValue({ subject: 'Unrelated subject' })
    expect(await resolveReplyTarget({ ...conversation, replyToId: 'other' })).toEqual({ ok: false })
    findFirst.mockClear()
    expect(await resolveReplyTarget({ ...conversation, replyToId: '../other' })).toEqual({ ok: false })
    expect(findFirst).not.toHaveBeenCalled()
  })
})
