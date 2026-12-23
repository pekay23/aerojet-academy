import 'server-only'
import { runtime } from './runtime'

const SOFT_DELETE_MODELS = new Set([
  'User',
  'AdminCalendarEvent',
  'AdminNote',
  'Enrollment',
  'Grade',
  'ExamEvent',
  'PoolMembership',
  'ExamBooking',
  'Payment',
])

export const softDeleteExtension = () =>
  runtime.Prisma.defineExtension({
    name: 'softDeleteExtension',
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          if (
            model &&
            SOFT_DELETE_MODELS.has(model) &&
            (operation === 'findUnique' ||
              operation === 'findFirst' ||
              operation === 'findMany' ||
              operation === 'count')
          ) {
            ;(args as Record<string, unknown>).where = {
              ...(((args as Record<string, unknown>).where || {}) as Record<string, unknown>),
              deletedAt: null,
            }
          }
          return query(args)
        },
      },
    },
  })
