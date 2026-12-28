import Link from 'next/link'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getAuthSession } from '@/lib/auth/helpers'
import { prismaUnfiltered } from '@/lib/prisma/client'
import { EmptyState } from '@/components/shared/EmptyState'

type PortalRole = 'APPLICANT' | 'INSTRUCTOR' | 'EXAMINER'
type Kind = 'messages' | 'notifications'
type Params = { page?: string; item?: string; folder?: string }

async function requireInbox(role: PortalRole) {
  const session = await getAuthSession()
  if (!session?.user || session.user.role !== role) redirect('/login')
  return session.user.id
}

async function markRead(role: PortalRole, kind: Kind, id?: string) {
  'use server'
  const userId = await requireInbox(role)
  if (kind === 'messages') {
    await prismaUnfiltered.message.updateMany({
      where: { recipientId: userId, ...(id ? { id } : {}), isRead: false },
      data: { isRead: true, readAt: new Date() },
    })
  } else {
    await prismaUnfiltered.notification.updateMany({
      where: { userId, ...(id ? { id } : {}), isRead: false },
      data: { isRead: true, readAt: new Date() },
    })
  }
  revalidatePath(`/${role.toLowerCase()}/${kind}`)
}

async function reply(role: PortalRole, id: string, form: FormData) {
  'use server'
  const userId = await requireInbox(role)
  const body = String(form.get('body') ?? '').trim()
  if (!body || body.length > 5000) return
  const original = await prismaUnfiltered.message.findFirst({
    where: { id, recipientId: userId },
    select: { senderId: true, subject: true, threadId: true },
  })
  if (!original) return
  await prismaUnfiltered.message.create({
    data: {
      senderId: userId,
      recipientId: original.senderId,
      body,
      subject: original.subject?.startsWith('Re:')
        ? original.subject
        : `Re: ${original.subject || 'Message'}`,
      threadId: original.threadId || id,
      replyToId: id,
    },
  })
  revalidatePath(`/${role.toLowerCase()}/messages`)
}

export default async function PortalInbox({
  role,
  kind,
  searchParams,
}: {
  role: PortalRole
  kind: Kind
  searchParams: Promise<Params>
}) {
  const userId = await requireInbox(role)
  const params = await searchParams
  const page = Math.max(1, Math.min(10000, Number.parseInt(params.page || '1', 10) || 1))
  const size = 25
  const sent = kind === 'messages' && params.folder === 'sent'
  const folderQuery = sent ? '&folder=sent' : ''
  const base = `/${role.toLowerCase()}/${kind}`
  const [total, rows] =
    kind === 'messages'
      ? await Promise.all([
          prismaUnfiltered.message.count({
            where: sent ? { senderId: userId } : { recipientId: userId },
          }),
          prismaUnfiltered.message.findMany({
            where: sent ? { senderId: userId } : { recipientId: userId },
            orderBy: { createdAt: 'desc' },
            skip: (page - 1) * size,
            take: size,
            select: {
              id: true,
              subject: true,
              body: true,
              isRead: true,
              createdAt: true,
              sender: {
                select: { email: true, profile: { select: { firstName: true, lastName: true } } },
              },
              recipient: {
                select: { email: true, profile: { select: { firstName: true, lastName: true } } },
              },
            },
          }),
        ]).then(
          ([count, messages]) =>
            [
              count,
              messages.map((m) => ({
                id: m.id,
                title: m.subject || 'Message',
                body: m.body,
                isRead: m.isRead,
                createdAt: m.createdAt,
                subtitle: sent
                  ? `To: ${m.recipient.profile ? `${m.recipient.profile.firstName} ${m.recipient.profile.lastName}` : m.recipient.email}`
                  : `From: ${m.sender.profile ? `${m.sender.profile.firstName} ${m.sender.profile.lastName}` : m.sender.email}`,
                linkUrl: null as string | null,
              })),
            ] as const
        )
      : await Promise.all([
          prismaUnfiltered.notification.count({ where: { userId } }),
          prismaUnfiltered.notification.findMany({
            where: { userId },
            orderBy: { createdAt: 'desc' },
            skip: (page - 1) * size,
            take: size,
            select: {
              id: true,
              title: true,
              message: true,
              type: true,
              isRead: true,
              createdAt: true,
              linkUrl: true,
            },
          }),
        ]).then(
          ([count, notifications]) =>
            [
              count,
              notifications.map((n) => ({
                id: n.id,
                title: n.title,
                body: n.message,
                isRead: n.isRead,
                createdAt: n.createdAt,
                subtitle: n.type,
                linkUrl: n.linkUrl,
              })),
            ] as const
        )
  const selected = rows.find((row) => row.id === params.item)
  const pages = Math.max(1, Math.ceil(total / size))
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-aerojet-blue text-2xl font-bold dark:text-white">
            {kind === 'messages' ? 'Messages' : 'Notifications'}
          </h1>
          <p className="text-muted-foreground text-sm">
            {total} {kind}
          </p>
        </div>
        {!sent && rows.some((row) => !row.isRead) && (
          <form action={markRead.bind(null, role, kind, undefined)}>
            <button className="min-h-11 rounded-lg border px-4 text-sm font-semibold">
              Mark all as read
            </button>
          </form>
        )}
      </div>
      {kind === 'messages' && (
        <nav aria-label="Message folders" className="flex gap-2">
          <Link
            href={base}
            aria-current={!sent ? 'page' : undefined}
            className={`min-h-11 rounded-lg border px-4 py-2 ${!sent ? 'bg-accent font-semibold' : ''}`}
          >
            Inbox
          </Link>
          <Link
            href={`${base}?folder=sent`}
            aria-current={sent ? 'page' : undefined}
            className={`min-h-11 rounded-lg border px-4 py-2 ${sent ? 'bg-accent font-semibold' : ''}`}
          >
            Sent
          </Link>
        </nav>
      )}
      {rows.length === 0 ? (
        <EmptyState
          title={total ? 'No items on this page' : `No ${kind} yet`}
          description={
            total
              ? 'Return to the first page to see your items.'
              : `New ${kind} will appear here when they arrive.`
          }
          action={
            total > 0 ? (
              <Link className="underline" href={base}>
                First page
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
          <ul className={`space-y-2 ${selected ? 'hidden lg:block' : ''}`}>
            {rows.map((row) => (
              <li key={row.id}>
                <Link
                  href={`${base}?page=${page}${folderQuery}&item=${encodeURIComponent(row.id)}`}
                  aria-current={selected?.id === row.id ? 'page' : undefined}
                  className={`hover:bg-accent block rounded-xl border p-4 ${selected?.id === row.id ? 'border-primary bg-accent' : 'bg-card'}`}
                >
                  <span className="flex items-start justify-between gap-2 font-semibold">
                    {row.title}
                    {!sent && !row.isRead && (
                      <span className="rounded-full bg-blue-100 px-2 py-1 text-xs text-blue-800">
                        Unread
                      </span>
                    )}
                  </span>
                  <span className="text-muted-foreground mt-1 block text-sm">
                    {row.subtitle} ·{' '}
                    {row.createdAt.toLocaleDateString('en-GB', { timeZone: 'UTC' })}
                  </span>
                  <span className="text-muted-foreground mt-2 block truncate text-sm">
                    {row.body}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {selected ? (
            <article className="bg-card min-w-0 space-y-4 rounded-xl border p-4 sm:p-6">
              <Link
                href={`${base}?page=${page}${folderQuery}`}
                className="text-primary inline-flex min-h-11 items-center text-sm font-semibold lg:hidden"
              >
                Back to list
              </Link>
              <h2 className="text-xl font-bold break-words">{selected.title}</h2>
              <p className="text-muted-foreground text-sm">
                {selected.subtitle} ·{' '}
                {selected.createdAt.toLocaleDateString('en-GB', { timeZone: 'UTC' })}
              </p>
              <p className="break-words whitespace-pre-wrap">{selected.body}</p>
              {!sent && !selected.isRead && (
                <form action={markRead.bind(null, role, kind, selected.id)}>
                  <button className="min-h-11 rounded-lg border px-4 text-sm font-semibold">
                    Mark as read
                  </button>
                </form>
              )}
              {selected.linkUrl?.startsWith('/') && !selected.linkUrl.startsWith('//') && (
                <Link
                  href={selected.linkUrl}
                  className="text-primary inline-flex min-h-11 items-center underline"
                >
                  Open related page
                </Link>
              )}
              {kind === 'messages' && !sent && (
                <form action={reply.bind(null, role, selected.id)} className="space-y-2">
                  <label htmlFor="reply-body" className="text-sm font-semibold">
                    Reply
                  </label>
                  <textarea
                    id="reply-body"
                    name="body"
                    required
                    maxLength={5000}
                    rows={4}
                    className="bg-background w-full rounded-lg border p-3"
                  />
                  <button className="bg-primary text-primary-foreground min-h-11 rounded-lg px-4 text-sm font-semibold">
                    Send reply
                  </button>
                </form>
              )}
            </article>
          ) : (
            <div className="text-muted-foreground hidden rounded-xl border border-dashed p-8 text-center lg:block">
              Select an item to read it.
            </div>
          )}
        </div>
      )}
      {pages > 1 && (
        <nav aria-label="Inbox pages" className="flex items-center justify-between gap-3">
          {page > 1 ? (
            <Link
              className="min-h-11 rounded-lg border px-4 py-2"
              href={`${base}?page=${page - 1}${folderQuery}`}
            >
              Previous
            </Link>
          ) : (
            <span />
          )}
          <span className="text-sm">
            {page} / {pages}
          </span>
          {page < pages ? (
            <Link
              className="min-h-11 rounded-lg border px-4 py-2"
              href={`${base}?page=${page + 1}${folderQuery}`}
            >
              Next
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  )
}
