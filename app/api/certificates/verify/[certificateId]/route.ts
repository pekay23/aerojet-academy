import { NextRequest } from 'next/server'
import { apiSuccess, apiError, withErrorHandler, RouteContext } from '@/lib/api/response'
import { lookupCertificate } from "@/lib/certificates/verification"

/**
 * GET /api/certificates/verify/[certificateId]
 * Public verification endpoint — no auth required.
 * Checks both the Certificate table and DocumentVerification revocation/expiry.
 */
export const GET = withErrorHandler(async (
  _req: NextRequest, ctx?: RouteContext) => {
  const { certificateId } = (await ctx!.params) as { certificateId: string }

  if (!certificateId) return apiError('certificateId is required', 400)

  const result = await lookupCertificate(certificateId)
  if (result.status !== 200) return apiError(result.error, result.status)
  const { certificate, verification } = result

  const studentName = certificate.student?.profile
    ? `${certificate.student.profile.firstName} ${certificate.student.profile.lastName}`
    : certificate.student?.email || 'Student'

  return apiSuccess({
    certificateId: certificate.certificateId,
    studentName,
    studentId: certificate.student?.studentProfile?.studentId || null,
    moduleCode: certificate.moduleCode,
    score: certificate.score,
    percentage: certificate.percentage,
    issuedAt: certificate.issuedAt.toISOString(),
    template: certificate.template,
    verified: certificate.verified,
    verificationCode: verification.code,
    revokedAt: verification.revokedAt?.toISOString() ?? null,
    expiresAt: verification.expiresAt?.toISOString() ?? null,
  })
})
