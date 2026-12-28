import { requirePermission, PERMISSIONS, canManageAccount } from '@/lib/auth/permissions'
import { NextRequest } from 'next/server'
import { prismaUnfiltered } from '@/lib/prisma/client'
import { apiSuccess, apiError, apiNotFound, withErrorHandler } from '@/lib/api/response'
import { createAuditLog } from '@/lib/audit/logger'

/**
 * POST /api/staff/users/[id]/toggle-password-change
 *
 * Toggles the mustChangePassword flag for a user.
 * Allows admin to temporarily bypass forced password change for verification,
 * then re-enable it afterward.
 */
export const POST = withErrorHandler(
  async (req: NextRequest, context?: { params: Record<string, string> }) => {
    const staff = await requirePermission(PERMISSIONS.MANAGE_USERS)
    const id = context?.params?.id
    if (!id) return apiError('User ID required')

    const user = await prismaUnfiltered.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        role: true,
        mustChangePassword: true,
        passwordChanged: true,
      },
    })

    if (!user) return apiNotFound('User not found')
    if (!canManageAccount(staff.role, user.role)) return apiError('Forbidden', 403)

    const newValue = !user.mustChangePassword

    await prismaUnfiltered.user.update({
      where: { id },
      data: { mustChangePassword: newValue },
    })

    await createAuditLog({
      action: 'SYSTEM_UPDATE',
      entity: 'User',
      entityId: id,
      userId: staff.id,
      description: newValue
        ? `Re-enabled forced password change for ${user.email}`
        : `Bypassed forced password change for ${user.email} (admin verification)`,
    })

    return apiSuccess({
      mustChangePassword: newValue,
      message: newValue
        ? 'Password change required on next login'
        : 'Password change bypassed — user can now log in without changing password',
    })
  }
)
