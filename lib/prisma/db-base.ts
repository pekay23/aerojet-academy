import 'server-only'
import type { PrismaClient } from '@prisma/client'
import { runtime } from './runtime'
import { PrismaNeon } from '@prisma/adapter-neon'
import { PrismaPg } from '@prisma/adapter-pg'
import { Pool } from 'pg'
import { workerRequest } from '../db/cloudflare'
import { createBuildTimeStub } from './build-stub'

type ClientName = 'base' | 'filtered' | 'heartbeat'
type Clients = Partial<Record<ClientName, PrismaClient>>
const requests = new WeakMap<object, Clients>()
const devGlobal = globalThis as typeof globalThis & { aerojetClients?: Clients }
const nodeClients: Clients =
  process.env.NODE_ENV === 'development' ? (devGlobal.aerojetClients ??= {}) : {}

// Resolve synchronously on first use. In particular, the first filtered query
// must never race extension initialization or fall back to an unfiltered client.
export function lazyClient(name: ClientName, create: (worker: boolean) => PrismaClient) {
  let buildStub: PrismaClient | undefined
  return new Proxy({} as PrismaClient, {
    get(_target, prop) {
      if (prop === 'then' || typeof prop === 'symbol') return undefined
      if (process.env.NEXT_PHASE === 'phase-production-build') {
        buildStub ??= createBuildTimeStub(name)
        return Reflect.get(buildStub, prop)
      }
      const request = workerRequest()
      let clients = nodeClients
      if (request) {
        clients = requests.get(request) ?? {}
        requests.set(request, clients)
      }
      const client = (clients[name] ??= create(Boolean(request)))
      const value = Reflect.get(client, prop)
      return typeof value === 'function' ? value.bind(client) : value
    },
  })
}

export function createDatabaseClient(worker: boolean, heartbeat = false) {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) throw new Error('DATABASE_URL environment variable is required')
  const dev = process.env.NODE_ENV === 'development'
  const neon = new URL(connectionString).hostname.endsWith('.neon.tech')
  const max = heartbeat ? 2 : worker ? 4 : dev ? 16 : 8
  const connectionTimeoutMillis = heartbeat
    ? 5000
    : Number(process.env.DB_CONNECT_TIMEOUT_MS) || 30000
  const config = {
    connectionString,
    max,
    connectionTimeoutMillis,
    idleTimeoutMillis: worker ? 1000 : heartbeat ? 10000 : 30000,
  }

  // Neon WebSockets support interactive transactions. Other Postgres hosts
  // use pg via nodejs_compat. Node keeps its dedicated TCP heartbeat pool.
  function adapter() {
    if (neon && (worker || (!dev && !heartbeat))) return new PrismaNeon(config)
    const pool = new Pool({
      ...config,
      ssl: dev && !worker ? { rejectUnauthorized: false } : heartbeat ? true : undefined,
    })
    pool.on('error', (error: Error) => console.error('[DB] Idle client error', error.message))
    return new PrismaPg(pool)
  }

  return new runtime.PrismaClient({ adapter: adapter(), log: dev ? ['error', 'warn'] : ['error'] })
}

export const prismaBase = lazyClient('base', createDatabaseClient)
export default prismaBase
