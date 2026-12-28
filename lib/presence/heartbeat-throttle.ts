// Coordinate best-effort presence pings across page loads and tabs on this origin.
const KEY = 'aerojet:presence:last-ping'

type TimestampStorage = Pick<Storage, 'getItem' | 'setItem'>

export function createHeartbeatThrottle() {
  let lastLocal = 0
  return (storage: () => TimestampStorage, now: number, intervalMs: number) => {
    let shared: TimestampStorage | undefined
    let lastShared = 0
    try {
      shared = storage()
      const value = Number(shared.getItem(KEY))
      if (Number.isFinite(value) && value > 0 && value <= now) lastShared = value
    } catch {
      // Storage can be unavailable in private browsing or restricted contexts.
    }
    const local = lastLocal <= now ? lastLocal : 0
    if (Math.max(local, lastShared) > 0 && now - Math.max(local, lastShared) < intervalMs) return false
    lastLocal = now
    try {
      shared?.setItem(KEY, String(now))
    } catch {
      // The in-memory timestamp still limits repeated pings in this document.
    }
    return true
  }
}
