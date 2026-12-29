'use client'
import { formatDate } from '@/lib/utils/formatters'

import { useRef, useState } from 'react'
import {
  ChevronDown,
  ChevronRight,
  Clock,
  CornerDownRight,
  Send,
  Loader2,
  User as _User,
} from 'lucide-react'
import { toast } from 'sonner'
import { useRouter } from 'next/navigation'
import { sendStaffMessage, markMessageAsRead } from '../../actions'
import { Badge } from '@/components/ui/badge'
import { PresencePill } from '@/components/shared/PresencePill'

type MessageUser = {
  id: string
  email: string
  role: string
  profile?: { firstName: string; lastName: string; profilePhotoUrl?: string | null } | null
  status?: string
}

type Message = {
  id: string
  senderId: string
  recipientId: string
  subject: string | null
  body: string
  isRead: boolean
  createdAt: Date
  replyToId: string | null
  sender: MessageUser | null
  recipient: MessageUser | null
}

type Thread = {
  root: Message
  replies: Message[]
  unreadCount: number
}

interface StaffMessageThreadProps {
  thread: Thread
  currentUserId: string
  recipients: { id: string; email: string; label: string }[]
}

function formatTime(date: Date) {
  const now = new Date()
  const diff = now.getTime() - date.getTime()
  const hours = diff / (1000 * 60 * 60)
  if (hours < 24) return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  if (hours < 168) return formatDate(date)
  return formatDate(date)
}

function userName(user: MessageUser | null | undefined): string {
  if (!user) return 'Deleted User'
  if (user.profile && user.profile.firstName && user.profile.lastName) {
    return `${user.profile.firstName} ${user.profile.lastName}`
  }
  return user.email
}

function isUserInactive(user: MessageUser | null | undefined): boolean {
  if (!user) return true
  return user.status === 'ARCHIVED' || user.status === 'SUSPENDED' || user.status === 'DELETED'
}

function MessageBubble({
  message,
  isOwn,
  onReply,
}: {
  message: Message
  isOwn: boolean
  onReply?: (msg: Message) => void
}) {
  const displayName = isOwn ? 'You' : userName(message.sender)
  return (
    <div className={`flex gap-3 ${isOwn ? 'flex-row-reverse' : 'flex-row'}`}>
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-black text-white shadow-sm ring-2 ring-white dark:ring-slate-900 ${
          isOwn ? 'bg-aerojet-blue' : 'bg-slate-400'
        }`}
      >
        {userName(message.sender).charAt(0).toUpperCase()}
      </div>
      <div
        className={`min-w-0 max-w-[80%] min-w-0 ${isOwn ? 'items-end' : 'items-start'} flex flex-col gap-1.5`}
      >
        <p
          className={`text-[10px] font-black tracking-widest text-slate-400 uppercase ${isOwn ? 'text-right' : 'text-left'}`}
        >
          {displayName} · {formatTime(message.createdAt)}
        </p>
        <div
          className={`max-w-full rounded-2xl px-4 py-3 text-sm leading-relaxed break-words whitespace-pre-wrap shadow-sm sm:px-5 ${
            isOwn
              ? 'bg-aerojet-blue rounded-tr-sm font-medium text-white shadow-blue-500/10'
              : 'rounded-tl-sm bg-slate-100 font-medium text-slate-800 dark:bg-slate-800 dark:text-slate-100'
          }`}
        >
          {message.body}
        </div>
        {!isOwn && onReply && (
          <button
            type="button"
            onClick={() => onReply(message)}
            className="hover:text-aerojet-blue focus-visible:outline-aerojet-blue flex min-h-8 items-center gap-1.5 rounded text-[10px] font-black tracking-widest text-slate-500 uppercase focus-visible:outline-2 focus-visible:outline-offset-2 dark:text-slate-400 dark:hover:text-blue-400"
          >
            <CornerDownRight className="h-3 w-3" />
            Reply
          </button>
        )}
      </div>
    </div>
  )
}

export default function StaffMessageThread({
  thread,
  currentUserId,
  recipients: _recipients,
}: StaffMessageThreadProps) {
  const [expanded, setExpanded] = useState(thread.unreadCount > 0)
  const [replyText, setReplyText] = useState('')
  const [replyTo, setReplyTo] = useState<Message | null>(null)
  const replyInput = useRef<HTMLInputElement>(null)
  const [sending, setSending] = useState(false)
  const router = useRouter()

  const allMessages = [thread.root, ...thread.replies].sort(
    (a, b) => a.createdAt.getTime() - b.createdAt.getTime()
  )

  const otherParticipant =
    thread.root.senderId === currentUserId ? thread.root.recipient : thread.root.sender
  const subjectDisplay = thread.root.subject || '(No subject)'
  const otherInactive = isUserInactive(otherParticipant)

  async function handleExpand() {
    if (!expanded) {
      const unreadIds = allMessages
        .filter((m) => m.recipientId === currentUserId && !m.isRead)
        .map((m) => m.id)
      for (const id of unreadIds) {
        await markMessageAsRead(id)
      }
      router.refresh()
    }
    setExpanded(!expanded)
  }

  async function handleSendReply() {
    if (!replyText.trim()) return
    if (otherInactive || !otherParticipant) {
      toast.error('Cannot reply — this user is no longer active.')
      return
    }
    setSending(true)
    try {
      const replySubject = subjectDisplay.startsWith('Re: ')
        ? subjectDisplay
        : `Re: ${subjectDisplay}`
      const res = await sendStaffMessage(otherParticipant.id, replySubject, replyText.trim(), replyTo?.id)
      if (!res || res.error) {
        toast.error(res?.error ?? 'Failed to send reply')
        return
      }
      toast.success('Reply sent')
      setReplyText('')
      setReplyTo(null)
      router.refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to send reply')
    } finally {
      setSending(false)
    }
  }

  return (
    <div
      className={`rounded-3xl border bg-white shadow-sm transition-all hover:shadow-md dark:bg-slate-900 ${
        otherInactive
          ? 'border-slate-200 opacity-75'
          : thread.unreadCount > 0
            ? 'border-blue-200 bg-blue-50/10 ring-2 ring-blue-500/5 dark:border-blue-900 dark:bg-blue-900/10'
            : 'border-slate-100 dark:border-slate-800'
      }`}
    >
      {/* Header */}
      <button
        onClick={handleExpand}
        aria-expanded={expanded}
        aria-controls={expanded ? `conversation-${thread.root.id}` : undefined}
        className="group grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 rounded-3xl px-4 py-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 sm:items-center sm:gap-5 sm:px-6 sm:py-5"
      >
        <div
          aria-hidden="true"
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-base font-black text-white shadow-sm sm:h-12 sm:w-12 sm:rounded-2xl ${
            thread.root.senderId === currentUserId ? 'bg-aerojet-blue' : 'bg-slate-500'
          }`}
        >
          {userName(otherParticipant).charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0 space-y-1">
          <p className="text-aerojet-blue text-base leading-snug font-black break-words dark:text-slate-100">
            {userName(otherParticipant)}
          </p>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {otherParticipant && (
              <span className="shrink-0 whitespace-nowrap">
                <PresencePill peerId={otherParticipant.id} />
              </span>
            )}
            {otherInactive && (
              <span className="shrink-0 rounded-full bg-slate-400 px-2 py-0.5 text-[9px] font-black tracking-widest text-white uppercase shadow-lg">
                Inactive
              </span>
            )}
            {!otherInactive && otherParticipant && (
              <Badge
                variant="outline"
                className="rounded-md border-slate-200 px-1.5 py-0 text-[9px] font-black tracking-widest text-slate-600 uppercase dark:border-slate-700 dark:text-slate-300"
              >
                {otherParticipant.role}
              </Badge>
            )}
            {thread.unreadCount > 0 && (
              <span className="shrink-0 animate-pulse rounded-full bg-red-100 px-2 py-0.5 text-[9px] font-black tracking-widest text-red-700 uppercase shadow-lg dark:bg-red-900/30 dark:text-red-400">
                New
              </span>
            )}
            <span className="flex items-center gap-1 text-xs text-slate-500 sm:hidden dark:text-slate-400">
              <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
              {formatTime(allMessages[allMessages.length - 1].createdAt)}
            </span>
            {allMessages.length > 1 && (
              <span className="text-xs text-slate-500 sm:hidden dark:text-slate-400">
                {allMessages.length} messages
              </span>
            )}
          </div>
          <p className="truncate text-sm font-bold text-slate-700 dark:text-slate-300">
            {subjectDisplay}
          </p>
          <p className="line-clamp-2 text-sm font-medium break-words text-slate-500 sm:line-clamp-1 dark:text-slate-400">
            {allMessages[allMessages.length - 1].body}
          </p>
        </div>
        <div className="flex flex-col items-end gap-2 sm:hidden" aria-hidden="true">
          {expanded ? (
            <ChevronDown className="h-5 w-5 text-slate-400" />
          ) : (
            <ChevronRight className="h-5 w-5 text-slate-400" />
          )}
        </div>
        <div className="hidden shrink-0 flex-col items-end gap-2.5 sm:flex">
          <span className="flex items-center gap-1.5 font-mono text-[10px] font-black tracking-widest whitespace-nowrap text-slate-400 uppercase">
            <Clock className="h-3 w-3" />
            {formatTime(allMessages[allMessages.length - 1].createdAt)}
          </span>
          {allMessages.length > 1 && (
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-black tracking-widest text-slate-500 uppercase dark:bg-slate-800 dark:text-slate-400">
              {allMessages.length} Messages
            </span>
          )}
          {expanded ? (
            <ChevronDown className="h-5 w-5 text-slate-300 transition-transform group-hover:text-slate-400" />
          ) : (
            <ChevronRight className="h-5 w-5 text-slate-300 transition-transform group-hover:text-slate-400" />
          )}
        </div>
      </button>

      {/* Expanded conversation */}
      {expanded && (
        <div
          id={`conversation-${thread.root.id}`}
          className="border-t border-slate-100 bg-slate-50/30 px-4 py-5 sm:px-6 sm:py-6 dark:border-slate-800 dark:bg-slate-800/20"
        >
          <div className="space-y-6">
            {allMessages.map((msg) => (
              <MessageBubble
                key={msg.id}
                message={msg}
                isOwn={msg.senderId === currentUserId}
                onReply={!otherInactive && otherParticipant ? (message) => {
                  setReplyTo(message)
                  replyInput.current?.focus()
                } : undefined}
              />
            ))}
          </div>

          {/* Reply box */}
          {!otherInactive && otherParticipant && (
            <div className="mt-8">
              {replyTo && (
                <div className="mb-3 flex items-start gap-3 rounded-xl bg-slate-100 p-3 text-sm dark:bg-slate-800">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">Replying to {userName(replyTo.sender)}</p>
                    <p className="line-clamp-2 break-words text-slate-600 dark:text-slate-300">{replyTo.body}</p>
                  </div>
                  <button type="button" onClick={() => setReplyTo(null)} className="shrink-0 rounded px-2 py-1 text-xs font-semibold">Cancel</button>
                </div>
              )}
              <div className="flex gap-3">
              <div className="relative min-w-0 flex-1">
                <input
                  type="text"
                  ref={replyInput}
                  aria-label="Reply message"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  onKeyDown={(e) =>
                    e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), handleSendReply())
                  }
                  placeholder={`Type a message to ${userName(otherParticipant)}…`}
                  className="focus:border-aerojet-blue focus:border-aerojet-blue/5 w-full rounded-2xl border border-slate-200 bg-white px-5 py-3.5 text-sm font-medium text-slate-900 placeholder-slate-400 shadow-sm transition-all focus:ring-4 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-blue-900 dark:focus:ring-blue-500/5"
                />
              </div>
              <button
                onClick={handleSendReply}
                aria-label="Send reply"
                disabled={sending || !replyText.trim()}
                className="group bg-aerojet-blue flex shrink-0 items-center justify-center rounded-2xl px-4 text-white shadow-xl transition-all hover:bg-[#003875] disabled:opacity-50 sm:px-6"
              >
                {sending ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <Send className="h-5 w-5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                )}
              </button>
              </div>
            </div>
          )}
          {otherInactive && (
            <p className="mt-4 text-xs text-slate-400 italic">
              This user is no longer active. You can view this conversation but cannot reply.
            </p>
          )}
        </div>
      )}
    </div>
  )
}
