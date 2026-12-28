import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, cleanup } from '@testing-library/react'
import Heartbeat from '@/components/shared/Heartbeat'

let clock = Date.now()
const originalStorage = Object.getOwnPropertyDescriptor(window, 'localStorage')
describe('Heartbeat', () => {
  beforeEach(() => {
    clock += 60_000
    vi.useFakeTimers()
    vi.setSystemTime(clock)
    const data = new Map<string, string>()
    Object.defineProperty(window, 'localStorage', { configurable: true, value: {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => { data.set(key, value) },
    } })
    vi.spyOn(global, 'fetch').mockResolvedValue({ ok: true } as Response)
  })
  afterEach(() => {
    cleanup()
    if (originalStorage) Object.defineProperty(window, 'localStorage', originalStorage)
    else Reflect.deleteProperty(window, 'localStorage')
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  it('renders nothing and pings on mount', () => {
    const { container } = render(<Heartbeat intervalMs={1000} />)
    expect(container.firstChild).toBeNull()
    expect(fetch).toHaveBeenCalledWith('/api/me/heartbeat', { method: 'POST', keepalive: true })
  })

  it('avoids a duplicate ping on remount and resumes at the interval', () => {
    const first = render(<Heartbeat intervalMs={1000} />)
    first.unmount()
    const second = render(<Heartbeat intervalMs={1000} />)
    expect(fetch).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(1000)
    expect(fetch).toHaveBeenCalledTimes(2)
    second.unmount()
    vi.advanceTimersByTime(1000)
    expect(fetch).toHaveBeenCalledTimes(2)
  })
})
