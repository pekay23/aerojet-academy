import bcrypt from 'bcryptjs'
import { PrismaClient, type UserRole } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'

// Deliberately ignore environment variables. This seed must never target live data.
// This seed is for the dedicated synthetic Cloudflare staging database only.
const connectionString = process.env.DATABASE_URL
if (process.env.SEED_STAGING_CONFIRM !== 'academy_staging_synthetic_20261228' || !connectionString)
  throw new Error('Explicit staging seed confirmation is required')
const target = new URL(connectionString)
if (!['postgres:', 'postgresql:'].includes(target.protocol) ||
    !['ep-lively-hall-bmns3op3.c-18.us-east-1.aws.neon.tech',
      'ep-lively-hall-bmns3op3-pooler.c-18.us-east-1.aws.neon.tech'].includes(target.hostname) ||
    target.pathname !== '/academy_staging_synthetic_20261228' ||
    (target.port && target.port !== '5432') || target.searchParams.get('sslmode') !== 'require' ||
    [...target.searchParams.keys()].some(k => !['sslmode', 'channel_binding'].includes(k)))
  throw new Error('Refusing to seed an unapproved database')
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) })

export default async function seed() {
  try {
    const [users, settings] = await Promise.all([prisma.user.count(), prisma.systemSetting.count()])
    if (users || settings) throw new Error('Refusing to seed a nonempty database')
    await prisma.systemSetting.upsert({
      where: { key: 'internal_exam_system_enabled' },
      create: { key: 'internal_exam_system_enabled', value: 'true', type: 'BOOLEAN' },
      update: { value: 'true' },
    })
    for (const name of [
      'Admin',
      'Staff',
      'Student',
      'Instructor',
      'Applicant',
      'Unpaid',
      'Examiner',
    ]) {
      const email = name.toLowerCase() + '@test.aerojet.academy'
      const data = {
        password: await bcrypt.hash(name + 'Test123!', 10),
        role: name === 'Unpaid' ? ('APPLICANT' as const) : (name.toUpperCase() as UserRole),
        status: 'ACTIVE' as const,
        emailVerified: new Date(),
        registrationPaid: name !== 'Unpaid',
        programmeChoice: name === 'Applicant' ? ('FULL_TIME_2YEAR' as const) : undefined,
        passwordChanged: true,
        hasCompletedTour: true,
        loginAttempts: 0,
        lockedUntil: null,
      }
      await prisma.user.upsert({
        where: { email },
        update: {
          ...data,
          studentProfile:
            name === 'Student' ? { update: { enrollmentType: 'MODULAR' } } : undefined,
        },
        create: {
          ...data,
          email,
          profile: { create: { firstName: name, lastName: 'Fixture' } },
          studentProfile:
            name === 'Student'
              ? { create: { studentId: 'TEST-001', enrollmentType: 'MODULAR' } }
              : undefined,
          staffProfile: ['Admin', 'Staff'].includes(name)
            ? { create: { employeeId: 'TEST-' + name } }
            : undefined,
          instructorProfile:
            name === 'Instructor'
              ? { create: { employeeId: 'TEST-INST', modulesQualified: [] } }
              : undefined,
          examinerProfile: name === 'Examiner' ? { create: {} } : undefined,
        },
      })
    }
    const [sender, recipient] = await Promise.all(
      ['staff', 'admin'].map((name) =>
        prisma.user.findUniqueOrThrow({ where: { email: `${name}@test.aerojet.academy` } })
      )
    )
    await prisma.message.upsert({
      where: { id: 'mobile-layout-fixture' },
      update: { isRead: true },
      create: {
        id: 'mobile-layout-fixture',
        senderId: sender.id,
        recipientId: recipient.id,
        subject: 'Layout fixture subject',
        body: 'A conversation preview for the mobile layout.',
        isRead: true,
      },
    })
    const student = await prisma.user.findUniqueOrThrow({ where: { email: 'student@test.aerojet.academy' } })
    await prisma.message.upsert({
      where: { id: 'student-unread-fixture' },
      update: { isRead: false, readAt: null },
      create: {
        id: 'student-unread-fixture',
        senderId: sender.id,
        recipientId: student.id,
        subject: 'Unread conversation fixture',
        body: 'A synthetic unread message.',
        isRead: false,
      },
    })
    await prisma.message.upsert({
      where: { id: 'student-mobile-layout-fixture' },
      update: { isRead: true },
      create: {
        id: 'student-mobile-layout-fixture',
        senderId: sender.id,
        recipientId: student.id,
        subject: 'Student layout fixture',
        body: 'A synthetic student conversation for layout testing.',
        isRead: true,
      },
    })
  } finally {
    await prisma.$disconnect()
  }
}

await seed().catch(() => { console.error('Synthetic staging seed failed'); process.exitCode = 1 })
