'use client'

const dirtyForms = new Set<string>()
const listeners = new Set<() => void>()
export function setFormDirty(id: string, dirty: boolean) {
  if (dirtyForms.has(id) === dirty) return
  if (dirty) dirtyForms.add(id)
  else dirtyForms.delete(id)
  listeners.forEach((listener) => listener())
}
export function hasUnsavedForms() {
  return dirtyForms.size > 0
}
export function subscribeUnsavedForms(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
