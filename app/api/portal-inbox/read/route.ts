import { NextResponse } from 'next/server'
import { getAuthSession } from '@/lib/auth/helpers'
import { prismaUnfiltered } from '@/lib/prisma/client'

export async function PATCH(request: Request) {
  const session = await getAuthSession()
  if (
    !session?.user ||
    !['APPLICANT', 'INSTRUCTOR', 'EXAMINER', 'STUDENT'].includes(session.user.role)
  ) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  let payload: { kind?: unknown; ids?: unknown }
  try {
    payload = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }
  if (
    !payload ||
    typeof payload !== 'object' ||
    !['messages', 'notifications'].includes(String(payload.kind)) ||
    !Array.isArray(payload.ids) ||
    payload.ids.length < 1 ||
    payload.ids.length > 100 ||
    !payload.ids.every((id) => typeof id === 'string' && id.length > 0 && id.length <= 100)
  ) {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }
  const ids: string[] = payload.ids
  const data = { isRead: true, readAt: new Date() }
  if (payload.kind === 'messages') {
    await prismaUnfiltered.message.updateMany({
      where: { recipientId: session.user.id, id: { in: ids } },
      data,
    })
  } else {
    await prismaUnfiltered.notification.updateMany({
      where: { userId: session.user.id, id: { in: ids } },
      data,
    })
  }
  return NextResponse.json({ ok: true })
}
