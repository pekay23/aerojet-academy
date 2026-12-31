import 'server-only'
import type { Prisma, PrismaClient } from '@prisma/client'
import { runtime } from './runtime'
import { AsyncLocalStorage } from 'async_hooks'

const rlsBypassStorage = new AsyncLocalStorage<boolean>()

const rlsBatchStorage = new AsyncLocalStorage<boolean>()

// Prisma's dynamic transaction argument shapes are intentionally loose; the real type
// guarantees come from the model/operation pair at runtime. Using `unknown` here forces
// every consumer to narrow before use, which is what we want at this extension boundary.
type TransactionArgs = unknown
type TransactionOptions = {
  maxWait?: number
  timeout?: number
  isolationLevel?: Prisma.TransactionIsolationLevel
}

// Request-scoped RLS transaction context.
// When set, queries reuse the existing transaction instead of opening a new one per query.
interface RlsTxContext {
  tx: Prisma.TransactionClient
  userId: string
  userRole?: string
}
const rlsTxStorage = new AsyncLocalStorage<RlsTxContext>()

function stripInternalPrismaArgs<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripInternalPrismaArgs(item)) as T
  }

  if (
    value &&
    typeof value === 'object' &&
    !(value instanceof Date) &&
    !(value instanceof Uint8Array)
  ) {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([key]) => !key.startsWith('__'))
      .map(([key, nestedValue]) => [key, stripInternalPrismaArgs(nestedValue)])

    return Object.fromEntries(entries) as T
  }

  return value
}

async function getSession() {
  if (process.env.NEXT_PHASE === 'phase-production-build') return null

  try {
    const { getCachedSession } = await import('@/lib/auth/session-context')
    const session = await getCachedSession()
    if (!session && process.env.NODE_ENV === 'development') {
      console.warn('[RLS] No active session - guest access.')
    }
    return session
  } catch {
    return null
  }
}

function applyRlsContext(
  client: Prisma.TransactionClient,
  userId: string,
  userRole?: string
) {
  if (userRole) {
    return client.$executeRaw(runtime.Prisma.sql`
      SELECT
        set_config('role', 'app_user', true),
        set_config('aerojet.user_id', ${userId}, true),
        set_config('aerojet.user_role', ${userRole}, true)
    `)
  } else {
    return client.$executeRaw(runtime.Prisma.sql`
      SELECT
        set_config('role', 'app_user', true),
        set_config('aerojet.user_id', ${userId}, true)
    `)
  }
}

export const rlsExtension = (baseClient: PrismaClient) =>
  runtime.Prisma.defineExtension({
    name: 'rlsExtensionHardened',

    client: {
      async $transaction<T>(this: T, args: TransactionArgs, options?: TransactionOptions) {
        const session = await getSession()
        const userId = session?.user?.id
        const userRole = session?.user?.role

        if (!userId) return baseClient.$transaction(args as never, options) as unknown as T

        if (typeof args === 'function') {
          const originalBlock = args as (tx: Prisma.TransactionClient) => Promise<T>
          return baseClient.$transaction(async (tx) => {
            await applyRlsContext(tx, userId, userRole)
            return originalBlock(tx)
          }, options) as unknown as T
        }

        // Prisma promises are opaque. Prepend the transaction-local role and
        // let Prisma execute the original promises in order on one connection.
        const batch = args as Prisma.PrismaPromise<unknown>[]
        const [, ...results] = await rlsBatchStorage.run(true, () =>
          baseClient.$transaction([applyRlsContext(baseClient, userId, userRole), ...batch], options)
        )
        return results as T
      },
    },

    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          const sanitizedArgs = stripInternalPrismaArgs(args)
          if (rlsBatchStorage.getStore()) return query(sanitizedArgs)

          const rlsModels = new Set([
            'User',
            'Profile',
            'StudentProfile',
            'StaffProfile',
            'InstructorProfile',
            'Wallet',
            'WalletTransaction',
            'Payment',
            'Invoice',
            'PaymentMilestone',
            'Enrollment',
            'FullTimeEnrollment',
            'ModularEnrollment',
            'TuitionBooking',
            'Grade',
            'AttendanceRecord',
            'ExamBooking',
            'ExamResult',
            'ExamBundle',
            'PoolMembership',
            'PoolWaitlist',
            'BookingEntitlement',
            'ExamExemption',
            'Notification',
            'Message',
            'FileUpload',
            'Referral',
            'AdminNote',
            'StudentLicenseTarget',
            'AuditLog',
          ])

          if (process.env.NEXT_PHASE === 'phase-production-build' || !rlsModels.has(model)) {
            return query(sanitizedArgs)
          }

          const session = await getSession()
          const userId = session?.user?.id
          if (!userId) return query(sanitizedArgs)

          const userRole = session?.user?.role
          if (
            userRole &&
            ['ADMIN', 'SUPER_ADMIN', 'STAFF', 'EXAMINER', 'INSTRUCTOR'].includes(userRole)
          ) {
            return query(sanitizedArgs)
          }

          if (rlsBypassStorage.getStore() === true) {
            return query(sanitizedArgs)
          }

          const modelKey = model.charAt(0).toLowerCase() + model.slice(1)

          const existingCtx = rlsTxStorage.getStore()
          if (existingCtx) {
            const existingTx = existingCtx.tx as unknown as Record<
              string,
              Record<string, (a: unknown) => Promise<unknown>>
            >
            return existingTx[modelKey][operation](sanitizedArgs)
          }

          return rlsBypassStorage.run(true, () =>
            baseClient.$transaction(
              async (tx) => {
                await applyRlsContext(tx, userId, userRole)
                const bypassTx = tx as unknown as Record<
                  string,
                  Record<string, (a: unknown) => Promise<unknown>>
                >
                return bypassTx[modelKey][operation](sanitizedArgs)
              },
              {
                maxWait: 30000,
                timeout: 60000,
              }
            )
          )
        },
      },
      async $queryRaw({ args, query }) {
        if (rlsBatchStorage.getStore()) return query(args)
        const sanitizedArgs = stripInternalPrismaArgs(args)

        const session = await getSession()
        if (!session?.user?.id) return query(sanitizedArgs)

        const userRole = session?.user?.role
        if (
          userRole &&
          ['ADMIN', 'SUPER_ADMIN', 'STAFF', 'EXAMINER', 'INSTRUCTOR'].includes(userRole)
        ) {
          return query(sanitizedArgs)
        }

        return baseClient.$transaction(
          async (tx) => {
            await applyRlsContext(tx, session.user.id, userRole)
            return query(sanitizedArgs)
          },
          {
            maxWait: 30000,
            timeout: 60000,
          }
        )
      },
    },
  })

export async function withRlsBatch<T>(fn: () => Promise<T>): Promise<T> {
  const session = await getSession()
  const userId = session?.user?.id
  if (!userId) return fn()

  const userRole = session?.user?.role
  if (userRole && ['ADMIN', 'SUPER_ADMIN', 'STAFF', 'EXAMINER', 'INSTRUCTOR'].includes(userRole)) {
    return fn()
  }

  const { prismaBase } = await import('./db-base')

  return prismaBase.$transaction(
    async (tx) => {
      await applyRlsContext(tx, userId, userRole)
      const ctx: RlsTxContext = { tx, userId, userRole }
      return rlsTxStorage.run(ctx, fn)
    },
    { maxWait: 30000, timeout: 60000 }
  )
}
