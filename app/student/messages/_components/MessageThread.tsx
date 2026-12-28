'use client'
import { formatDate } from '@/lib/utils/formatters'

import { useRef, useState } from 'react'
import { ChevronDown, ChevronRight, CornerDownRight, Send, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { useRouter } from 'next/navigation'
import { sendMessage } from '../../actions'
import { markMessageAsRead } from '../../actions'
import { PresencePill } from '@/components/shared/PresencePill'

type MessageUser = {
  id: string
  email: string
  profile?: { firstName: string; lastName: string } | null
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
  sender: MessageUser
  recipient: MessageUser
}

type Thread = {
  root: Message
  replies: Message[]
  unreadCount: number
}

interface MessageThreadProps {
  thread: Thread
  currentUserId: string
}

function formatTime(date: Date) {
  const now = new Date()
  const diff = now.getTime() - date.getTime()
  const hours = diff / (1000 * 60 * 60)
  if (hours < 24) return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  if (hours < 168) return formatDate(date)
  return formatDate(date)
}

function userName(user: MessageUser) {
  return user.profile ? `${user.profile.firstName} ${user.profile.lastName}` : user.email
}

function MessageBubble({
  message,
  isOwn,
  onReply,
}: {
  message: Message
  isOwn: boolean
  onReply: (msg: Message) => void
}) {
  return (
    <div className={`flex gap-3 ${isOwn ? 'flex-row-reverse' : 'flex-row'}`}>
      <div
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white ${isOwn ? 'bg-blue-800' : 'bg-slate-400'}`}
      >
        {userName(isOwn ? message.sender : message.recipient)
          .charAt(0)
          .toUpperCase()}
      </div>
      <div
        className={`min-w-0 max-w-[75%] ${isOwn ? 'items-end' : 'items-start'} flex flex-col gap-1`}
      >
        <p
          className={`text-xs text-slate-500 dark:text-slate-400 ${isOwn ? 'text-right' : 'text-left'}`}
        >
          {isOwn ? 'You' : userName(message.sender)} · {formatTime(message.createdAt)}
        </p>
        <div
          className={`rounded-2xl px-4 py-3 text-sm leading-relaxed break-words ${
            isOwn
              ? 'rounded-tr-sm bg-blue-800 text-white'
              : 'rounded-tl-sm bg-slate-100 text-slate-800'
          }`}
        >
          {message.body}
        </div>
        {!isOwn && (
          <button
            type="button"
            onClick={() => onReply(message)}
            className="flex min-h-8 items-center gap-1 rounded text-xs text-slate-500 hover:text-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 dark:text-slate-400"
          >
            <CornerDownRight className="h-3 w-3" />
            Reply
          </button>
        )}
      </div>
    </div>
  )
}

export default function MessageThread({ thread, currentUserId }: MessageThreadProps) {
  const [expanded, setExpanded] = useState(thread.unreadCount > 0)
  const [replyTo, setReplyTo] = useState<Message | null>(null)
  const replyInput = useRef<HTMLInputElement>(null)
  const [replyText, setReplyText] = useState('')
  const [sending, setSending] = useState(false)
  // Optimistic local unread count — zeroed immediately on open so the badge
  // disappears without waiting for a round-trip or page refresh.
  const [localUnreadCount, setLocalUnreadCount] = useState(thread.unreadCount)
  const router = useRouter()

  const allMessages = [thread.root, ...thread.replies].sort(
    (a, b) => a.createdAt.getTime() - b.createdAt.getTime()
  )

  const otherParticipant =
    thread.root.senderId === currentUserId ? thread.root.recipient : thread.root.sender
  const subjectDisplay = thread.root.subject || '(No subject)'

  async function markThreadRead() {
    if (localUnreadCount === 0) return
    // Clear badge immediately (optimistic)
    setLocalUnreadCount(0)
    const unreadIds = allMessages
      .filter((m) => m.recipientId === currentUserId && !m.isRead)
      .map((m) => m.id)
    if (unreadIds.length > 0) {
      try {
        const results = await Promise.all(unreadIds.map((id) => markMessageAsRead(id)))
        if (results.some((result) => 'error' in result)) throw new Error('Read update failed')
        router.refresh()
      } catch {
        setLocalUnreadCount(localUnreadCount)
        toast.error('Unable to mark this conversation as read. Please try again.')
      }
    }
  }

  async function handleExpand() {
    const opening = !expanded
    setExpanded(opening)
    if (opening) {
      await markThreadRead()
    }
  }

  async function handleSendReply() {
    if (!replyText.trim()) return
    setSending(true)
    try {
      const res = await sendMessage(
        otherParticipant.id,
        subjectDisplay.startsWith('Re: ') ? subjectDisplay : `Re: ${subjectDisplay}`,
        replyText.trim(),
        replyTo?.id
      )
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
      className={`rounded-2xl border bg-white shadow-sm transition-shadow hover:shadow-md dark:bg-slate-900 ${
        localUnreadCount > 0 ? 'border-blue-200' : 'border-slate-100'
      }`}
    >
      {/* Thread header – click to expand */}
      <button
        type="button"
        onClick={handleExpand}
        aria-expanded={expanded}
        aria-controls={expanded ? `student-conversation-${thread.root.id}` : undefined}
        className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 rounded-2xl px-4 py-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 sm:items-center sm:gap-4 sm:px-5"
      >
        <div
          aria-hidden="true"
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white ${
            thread.root.senderId === currentUserId ? 'bg-blue-800' : 'bg-slate-500'
          }`}
        >
          {userName(otherParticipant).charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0 space-y-1">
          <p className="text-sm font-bold break-words text-slate-900 dark:text-slate-100">
            {userName(otherParticipant)}
          </p>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <PresencePill peerId={otherParticipant.id} />
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {formatTime(allMessages[allMessages.length - 1].createdAt)}
            </span>
            {localUnreadCount > 0 && (
              <span className="rounded-full bg-blue-500 px-1.5 py-0.5 text-xs font-bold text-white">
                {localUnreadCount} new
              </span>
            )}
            {allMessages.length > 1 && (
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {allMessages.length} messages
              </span>
            )}
          </div>
          <p className="truncate text-sm font-semibold text-slate-700 dark:text-slate-300">{subjectDisplay}</p>
          <p className="line-clamp-2 text-xs break-words text-slate-500 dark:text-slate-400 sm:line-clamp-1">
            {allMessages[allMessages.length - 1].body}
          </p>
        </div>
        {expanded ? (
          <ChevronDown aria-hidden="true" className="h-4 w-4 text-slate-400" />
        ) : (
          <ChevronRight aria-hidden="true" className="h-4 w-4 text-slate-400" />
        )}
      </button>

      {/* Expanded conversation */}
      {expanded && (
        <div
          id={`student-conversation-${thread.root.id}`}
          className="border-t border-slate-100 px-4 pt-4 pb-4 dark:border-slate-800 sm:px-5"
          onClick={markThreadRead}
        >
          <div className="space-y-4">
            {allMessages.map((msg) => (
              <MessageBubble
                key={msg.id}
                message={msg}
                isOwn={msg.senderId === currentUserId}
                onReply={(message) => {
                  setReplyTo(message)
                  replyInput.current?.focus()
                }}
              />
            ))}
          </div>

          {/* Reply box */}
          {replyTo && (
            <div className="mt-4 flex items-start gap-3 rounded-xl bg-slate-100 p-3 text-sm dark:bg-slate-800">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">Replying to {userName(replyTo.sender)}</p>
                <p className="line-clamp-2 break-words text-slate-600 dark:text-slate-300">{replyTo.body}</p>
              </div>
              <button type="button" onClick={() => setReplyTo(null)} className="shrink-0 rounded px-2 py-1 text-xs font-semibold">Cancel</button>
            </div>
          )}
          <div className="mt-4 flex gap-2">
            <input
              type="text"
              ref={replyInput}
              aria-label="Reply message"
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              onKeyDown={(e) =>
                e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), handleSendReply())
              }
              placeholder={`Reply to ${userName(otherParticipant)}…`}
              className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-800 focus:ring-2 focus:ring-blue-800/20 focus:outline-none dark:border-slate-700 dark:text-slate-100"
            />
            <button
              type="button"
              aria-label="Send reply"
              onClick={handleSendReply}
              disabled={sending || !replyText.trim()}
              className="flex items-center gap-1.5 rounded-xl bg-blue-800 px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-[#003875] disabled:opacity-50"
            >
              {sending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
