import 'server-only'
import { createRequire } from 'module'

const require = createRequire(import.meta.url)
const PrismaRuntime = require('@prisma/client').Prisma as { defineExtension: (config: unknown) => unknown }

interface SupabaseModelLike {
  upsert(args: {
    where: { id: string }
    create: Record<string, unknown>
    update: Record<string, unknown>
  }): Promise<unknown>
  delete(args: { where: { id: string } }): Promise<unknown>
}

export const supabaseSyncExtension = () => PrismaRuntime.defineExtension({
  name: 'supabaseSyncExtension',
  query: {
    $allModels: {
      async $allOperations({ model, operation, args, query }: { model: string; operation: string; args: unknown; query: (a: unknown) => Promise<unknown> }) {
        const result = await query(args)

        const { isBackupEnabled } = require('@/lib/supabase/client')
        if (model && isBackupEnabled()) {
          const modelKey = ((model as string).charAt(0).toLowerCase() + (model as string).slice(1)) as string

          const { transformForSupabase, BACKUP_MODELS } = require('@/lib/supabase/dual-write')
          const { getSupabasePrismaClient } = require('@/lib/supabase/dual-write')

          if ((BACKUP_MODELS as readonly string[]).includes(modelKey)) {
            setTimeout(async () => {
              try {
                const supabase = await getSupabasePrismaClient()
                if (!supabase) return

            if ((BACKUP_MODELS as readonly string[]).includes(modelKey)) {
              setTimeout(async () => {
                try {
                  const supabase = await getSupabasePrismaClient()
                  if (!supabase) return

                  const supabaseModel = (supabase as Record<string, Record<string, unknown>>)[
                    modelKey
                  ]
                  if (!supabaseModel) return

                  const transformed = result
                    ? (transformForSupabase(result) as unknown as Record<string, unknown>)
                    : null

                  if (operation === 'create' || operation === 'update' || operation === 'upsert') {
                    if (transformed && transformed.id) {
                      await (supabaseModel as unknown as SupabaseModelLike).upsert({
                        where: { id: transformed.id as string },
                        create: transformed,
                        update: transformed,
                      })
                    }
                  } else if (operation === 'delete') {
                    if (transformed && transformed.id) {
                      await (supabaseModel as unknown as SupabaseModelLike)
                        .delete({
                          where: { id: transformed.id as string },
                        })
                        .catch(() => {})
                    }
                  }
                } catch (error) {
                  console.error(
                    `[Supabase Sync Extension Error] failed for ${model}/${operation}:`,
                    error
                  )
                }
              }, 0)
            }
          }

          return result
        },
      },
    },
  })
