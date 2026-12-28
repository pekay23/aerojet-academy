import { requirePermission, PERMISSIONS } from '@/lib/auth/permissions'
import { withErrorHandler } from '@/lib/api/response'
import { NextResponse } from 'next/server'
import { prismaUnfiltered } from '@/lib/prisma/client'
import { createAuditLog } from '@/lib/audit/logger'

export const POST = withErrorHandler<{ id: string }>(async (req, { params }) => {
  const actor = await requirePermission(PERMISSIONS.APPROVE_PAYMENTS)
  const { id } = await params
  const actorId = actor.id
  const { reason } = await req.json()

  if (typeof reason !== 'string' || !reason.trim()) {
    return NextResponse.json({ error: 'Rejection reason is required' }, { status: 400 })
  }

  const user = await prismaUnfiltered.user.findUnique({ where: { id } })
  if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 })
  if (user.role !== 'APPLICANT')
    return NextResponse.json({ error: 'User is not an applicant' }, { status: 400 })

  await prismaUnfiltered.user.update({
    where: { id },
    data: { status: 'ARCHIVED' },
  })

  // Reject any pending registration payment
  await prismaUnfiltered.payment.updateMany({
    where: { userId: id, status: 'PENDING', referenceType: 'REGISTRATION' },
    data: {
      status: 'REJECTED',
      rejectedAt: new Date(),
      rejectedBy: actorId,
      rejectionReason: reason,
    },
  })

  await createAuditLog({
    action: 'APPLICANT_REJECTED',
    entity: 'users',
    entityId: id,
    userId: actorId,
    description: `Applicant rejected: ${user.email}. Reason: ${reason}`,
  })

  return NextResponse.json({ success: true })
})
