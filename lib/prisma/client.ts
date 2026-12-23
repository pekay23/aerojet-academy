import 'server-only'
import type { PrismaClient } from '@prisma/client'
import { lazyClient, prismaBase } from './db-base'
import { softDeleteExtension } from './soft-delete-extension'
import { rlsExtension } from './rls-hardened'

export const prisma = lazyClient('filtered', () => {
  const softDeleted = prismaBase.$extends(softDeleteExtension())
  return softDeleted.$extends(
    rlsExtension(softDeleted as unknown as PrismaClient)
  ) as unknown as PrismaClient
})

export const prismaUnfiltered = prismaBase
export default prisma
