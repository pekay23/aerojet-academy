import 'server-only'
import { getCertificateByNumber } from './queries'
import { verifyDocument } from '@/lib/document-verification'

// Resolve directly on the server. A self-fetch would traverse the public WAF
// and could return a challenge or a response from the previous deployment.
export async function lookupCertificate(id: string) {
  const certificate = await getCertificateByNumber(id)
  if (!certificate) return { status: 404, error: 'Certificate not found' } as const
  if (!certificate.verified) return { status: 404, error: 'This certificate has not been verified' } as const
  const verification = await verifyDocument(undefined, id)
  if (!verification) return { status: 410, error: 'This certificate has been revoked or expired' } as const
  return { status: 200, certificate, verification } as const
}
