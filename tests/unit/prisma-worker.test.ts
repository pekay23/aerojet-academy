// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  ctx: {},
  outsideTransaction: vi.fn(),
  session: vi.fn<() => Promise<null | { user: { id: string; role: string } }>>(async () => null),
  setup: vi.fn(async (_query: { sql: string; args: unknown[] }) => 1),
  sql: vi.fn(async (_query: { sql: string; args: unknown[] }) => ({
    rows: [],
    columnNames: [],
    columnTypes: [],
  })),
  commit: vi.fn(async () => {}),
  rollback: vi.fn(async () => {}),
}))
vi.unmock('@/lib/prisma/db-base')
vi.unmock('@/lib/prisma/client')
vi.mock('@opennextjs/cloudflare', () => ({ getCloudflareContext: () => ({ ctx: state.ctx }) }))
vi.mock('@/lib/auth/session-context', () => ({ getCachedSession: state.session }))
// Use the generated Prisma client and query compiler. Only the database transport is fake.
vi.mock('@prisma/adapter-neon', () => ({
  PrismaNeon: class {
    provider = 'postgres'
    adapterName = '@prisma/adapter-neon'
    async connect() {
      return {
        provider: this.provider,
        adapterName: this.adapterName,
        queryRaw: (query: Parameters<typeof state.sql>[0]) => {
          state.outsideTransaction()
          return state.sql(query)
        },
        dispose: async () => {},
        startTransaction: async () => ({
          options: { usePhantomQuery: true },
          queryRaw: state.sql,
          executeRaw: state.setup,
          commit: state.commit,
          rollback: state.rollback,
        }),
      }
    }
  },
}))

import { prisma, prismaUnfiltered } from '@/lib/prisma/client'
import { heartbeatPrisma } from '@/lib/prisma/heartbeat-client'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.clearAllMocks()
  state.ctx = {}
  state.session.mockResolvedValue(null)
})

function request() {
  vi.stubEnv('CLOUDFLARE_WORKER', '1')
  vi.stubEnv('DATABASE_URL', 'postgresql://test:test@example.neon.tech/test')
}

it('preserves filters and applies soft delete from the first protected query', async () => {
  request()
  await prisma.user.findMany({
    where: { OR: [{ email: 'a@example.org' }, { email: 'b@example.org' }] },
    select: { id: true },
  })
  const { sql, args } = state.sql.mock.calls[0][0]
  expect(sql).toContain(' OR ')
  expect(sql).toContain('"deletedAt" IS NULL')
  expect(sql).not.toContain('"password"')
  expect(args).toContain('a@example.org')
  await prismaUnfiltered.user.findMany({ select: { id: true } })
  expect(state.sql.mock.calls[1][0].sql).not.toContain('deletedAt')
})

it('rolls back callback errors and executes batch queries before commit', async () => {
  request()
  await expect(
    prismaUnfiltered.$transaction(async (tx) => {
      await tx.user.findMany({ select: { id: true } })
      throw new Error('abort')
    })
  ).rejects.toThrow('abort')
  expect(state.rollback).toHaveBeenCalledTimes(1)
  expect(state.commit).not.toHaveBeenCalled()
  const result = await prismaUnfiltered.$transaction([
    prismaUnfiltered.user.findMany({ select: { id: true } }),
    prismaUnfiltered.user.findMany({ select: { email: true } }),
  ])
  expect(result).toEqual([[], []])
  expect(state.commit).toHaveBeenCalledTimes(1)
})

it('isolates client pools across requests and from heartbeat traffic', () => {
  request()
  const first = prismaUnfiltered.user
  expect(prismaUnfiltered.user).toBe(first)
  expect(heartbeatPrisma.user).not.toBe(first)
  state.ctx = {}
  expect(prismaUnfiltered.user).not.toBe(first)
})

it('retains the Node singleton and fails closed without a database URL', () => {
  vi.stubEnv('CLOUDFLARE_WORKER', undefined)
  vi.stubEnv('BUILD_FOR_CLOUDFLARE', '0')
  vi.stubEnv('DATABASE_URL', undefined)
  expect(() => prismaUnfiltered.user).toThrow('DATABASE_URL')
  vi.stubEnv('DATABASE_URL', 'postgresql://test:test@example.neon.tech/test')
  const first = prismaUnfiltered.user
  state.ctx = {}
  expect(prismaUnfiltered.user).toBe(first)
})

it('applies authenticated RLS once in the same transaction as a native batch', async () => {
  request()
  state.session.mockResolvedValue({ user: { id: 'student1', role: 'STUDENT' } })
  const results = await prisma.$transaction([
    prisma.user.findMany({ select: { id: true } }),
    prisma.user.findMany({ select: { email: true } }),
  ])
  expect(results).toEqual([[], []])
  expect(state.setup).toHaveBeenCalledTimes(1)
  expect(state.setup.mock.calls[0][0].args).toEqual(['student1', 'STUDENT'])
  expect(state.setup.mock.invocationCallOrder[0]).toBeLessThan(
    state.sql.mock.invocationCallOrder[0]
  )
  expect(state.outsideTransaction).not.toHaveBeenCalled()
  expect(state.sql).toHaveBeenCalledTimes(2)
  expect(state.sql.mock.calls[0][0].sql).toContain('"deletedAt" IS NULL')
  expect(state.commit).toHaveBeenCalledTimes(1)
  state.sql.mockRejectedValueOnce(new Error('query failed'))
  await expect(prisma.$transaction([prisma.user.findMany()])).rejects.toThrow()
  expect(state.rollback).toHaveBeenCalledTimes(1)
  expect(state.commit).toHaveBeenCalledTimes(1)
})
