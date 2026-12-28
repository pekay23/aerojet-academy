'use client'

import { useEffect, useSyncExternalStore, useRef } from 'react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  cancelConfirmations,
  currentConfirmation,
  finishConfirmation,
  serverConfirmation,
  subscribeConfirmations,
} from '@/lib/ui/confirm-action'

export function ConfirmationProvider() {
  const request = useSyncExternalStore(
    subscribeConfirmations,
    currentConfirmation,
    serverConfirmation
  )
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (request?.kind === 'input') {
      const frame = requestAnimationFrame(() => input.current?.focus())
      return () => cancelAnimationFrame(frame)
    }
  }, [request])
  useEffect(() => () => cancelConfirmations(), [])
  const destructive =
    !!request && /\b(delete|remove|revoke|reset|void|discard)\b/i.test(request.message)
  return (
    <AlertDialog
      open={!!request}
      onOpenChange={(open) => {
        if (!open) finishConfirmation(false)
      }}
    >
      <AlertDialogContent onCloseAutoFocus={(event) => event.preventDefault()}>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {request?.kind === 'input'
              ? 'Enter details'
              : destructive
                ? 'Confirm this change'
                : 'Please confirm'}
          </AlertDialogTitle>
          <AlertDialogDescription>{request?.message}</AlertDialogDescription>
        </AlertDialogHeader>
        {request?.kind === 'input' && (
          <input
            key={request.message}
            ref={input}
            defaultValue={request.defaultValue}
            aria-label={request.message}
            className="bg-background min-h-11 w-full rounded-lg border px-3"
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                finishConfirmation(event.currentTarget.value)
              }
            }}
          />
        )}
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            className={
              destructive
                ? 'bg-destructive text-destructive-foreground hover:bg-destructive/90'
                : undefined
            }
            onClick={(event) => {
              event.preventDefault()
              finishConfirmation(request?.kind === 'input' ? (input.current?.value ?? '') : true)
            }}
          >
            Confirm
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
