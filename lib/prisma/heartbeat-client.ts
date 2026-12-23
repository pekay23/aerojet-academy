import 'server-only'
import { createDatabaseClient, lazyClient } from './db-base'

export const heartbeatPrisma = lazyClient('heartbeat', (worker) =>
  createDatabaseClient(worker, true)
)
export default heartbeatPrisma
