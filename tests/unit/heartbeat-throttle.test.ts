import { describe, expect, it } from 'vitest'
import { createHeartbeatThrottle } from '@/lib/presence/heartbeat-throttle'

function storageFixture() {
  const data = new Map<string, string>()
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value) },
  }
}

describe('presence heartbeat throttle', () => {
  it('shares the interval across documents and tabs', () => {
    const storage = storageFixture()
    const first = createHeartbeatThrottle()
    const second = createHeartbeatThrottle()
    expect(first(() => storage, 100_000, 30_000)).toBe(true)
    expect(second(() => storage, 100_001, 30_000)).toBe(false)
    expect(second(() => storage, 130_000, 30_000)).toBe(true)
  })

  it('falls back to document memory when storage is unavailable', () => {
    const claim = createHeartbeatThrottle()
    const unavailable = () => { throw new Error('Storage disabled') }
    expect(claim(unavailable, 100_000, 30_000)).toBe(true)
    expect(claim(unavailable, 100_001, 30_000)).toBe(false)
    expect(claim(unavailable, 130_000, 30_000)).toBe(true)
  })

  it('ignores invalid or future timestamps', () => {
    const storage = storageFixture()
    storage.setItem('aerojet:presence:last-ping', '9999999')
    expect(createHeartbeatThrottle()(() => storage, 100_000, 30_000)).toBe(true)
    storage.setItem('aerojet:presence:last-ping', 'invalid')
    expect(createHeartbeatThrottle()(() => storage, 100_000, 30_000)).toBe(true)
  })
})
