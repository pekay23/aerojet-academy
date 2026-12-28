import 'server-only'
import { prismaUnfiltered } from '@/lib/prisma/client'

function baseSubject(subject: string | null) {
  return (subject ?? '').replace(/^Re:\s*/i, '').trim().toLowerCase() || '(no subject)'
}

// A reply may only reference a message in the same conversation between these participants.
export async function resolveReplyTarget({
  replyToId,
  senderId,
  recipientId,
  subject,
}: {
  replyToId?: string
  senderId: string
  recipientId: string
  subject: string
}): Promise<{ ok: true; replyToId?: string } | { ok: false }> {
  if (replyToId === undefined) return { ok: true }
  if (typeof replyToId !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(replyToId))
    return { ok: false }

  const target = await prismaUnfiltered.message.findFirst({
    where: {
      id: replyToId,
      OR: [
        { senderId, recipientId },
        { senderId: recipientId, recipientId: senderId },
      ],
    },
    select: { subject: true },
  })
  if (!target || baseSubject(target.subject) !== baseSubject(subject)) return { ok: false }
  return { ok: true, replyToId }
}
