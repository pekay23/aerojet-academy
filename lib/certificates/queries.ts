import 'server-only'
import { prismaUnfiltered } from '@/lib/prisma/client'

// Public verification reads must not load PDF rendering dependencies.
export async function getCertificateByNumber(certificateId: string) {
  return prismaUnfiltered.certificate.findUnique({
    where: { certificateId },
    include: {
      student: {
        select: {
          id: true,
          email: true,
          profile: { select: { firstName: true, lastName: true } },
          studentProfile: { select: { studentId: true } },
        },
      },
    },
  })
}
