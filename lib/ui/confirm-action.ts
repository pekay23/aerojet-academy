'use client'

type Request = {
  message: string
  kind: 'confirm' | 'input'
  defaultValue?: string
  resolve: (value: boolean | string | null) => void
  returnFocus: HTMLElement | null
}
let requests: Request[] = []
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((listener) => listener())

export const subscribeConfirmations = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
export const currentConfirmation = () => requests[0] ?? null
export const serverConfirmation = () => null

/** Resolve only after the user explicitly confirms or cancels. */
export function confirmAction(message: string): Promise<boolean> {
  return new Promise((resolve) => {
    requests = [
      ...requests,
      {
        message,
        kind: 'confirm',
        resolve: (value) => resolve(value === true),
        returnFocus: document.activeElement instanceof HTMLElement ? document.activeElement : null,
      },
    ]
    notify()
  })
}

export function requestInput(message: string, defaultValue = ''): Promise<string | null> {
  return new Promise((resolve) => {
    requests = [
      ...requests,
      {
        message,
        kind: 'input',
        defaultValue,
        resolve: (value) => resolve(typeof value === 'string' ? value : null),
        returnFocus: document.activeElement instanceof HTMLElement ? document.activeElement : null,
      },
    ]
    notify()
  })
}

export function finishConfirmation(confirmed: boolean | string | null) {
  const request = requests[0]
  if (!request) return
  requests = requests.slice(1)
  request.resolve(confirmed)
  notify()
  if (!requests.length) {
    setTimeout(() => {
      if (request.returnFocus?.isConnected) request.returnFocus.focus()
    }, 0)
  }
}

export function cancelConfirmations() {
  const pending = requests
  requests = []
  pending.forEach((request) => request.resolve(null))
  notify()
}
