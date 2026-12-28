import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const mocks = vi.hoisted(() => ({
  config: vi.fn(),
  rateLimit: vi.fn(),
  findUser: vi.fn(),
  transaction: vi.fn(),
  send: vi.fn(),
}))

vi.mock('@/lib/settings', () => ({ getRegistrationConfig: mocks.config }))
vi.mock('@/lib/prisma/client', () => ({
  default: { user: { findFirst: mocks.findUser }, $transaction: mocks.transaction },
}))
vi.mock('@/lib/auth/helpers', () => ({
  checkRateLimit: mocks.rateLimit,
  getClientIp: () => '127.0.0.1',
  generateRegistrationCode: vi.fn(),
  generateToken: vi.fn(),
  hashPassword: vi.fn(),
}))
vi.mock('@/lib/email/service', () => ({ sendEmailVerificationEmail: mocks.send }))
vi.mock('@/lib/audit/logger', () => ({ createAuditLog: vi.fn(), AuditAction: {} }))
vi.mock('@/lib/admissions/state-machine', () => ({
  isPipelineEnabled: vi.fn(),
  transitionApplication: vi.fn(),
}))
vi.mock('@/lib/analytics/events', () => ({
  trackRegistration: vi.fn(),
  trackReferralClick: vi.fn(),
}))

import { POST } from '@/app/api/public/register/route'

function request() {
  return new NextRequest('https://example.test/api/public/register', {
    method: 'POST',
    body: JSON.stringify({}),
    headers: { 'content-type': 'application/json' },
  })
}

describe('public registration availability', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.rateLimit.mockReturnValue(true)
  })

  it('rejects closed registration before reading or writing account data', async () => {
    mocks.config.mockResolvedValue({ isOpen: false })
    const response = await POST(request())
    expect(response.status).toBe(403)
    expect(mocks.findUser).not.toHaveBeenCalled()
    expect(mocks.transaction).not.toHaveBeenCalled()
    expect(mocks.send).not.toHaveBeenCalled()
  })

  it('continues normal input validation when registration is open', async () => {
    mocks.config.mockResolvedValue({ isOpen: true })
    expect((await POST(request())).status).toBe(400)
    expect(mocks.transaction).not.toHaveBeenCalled()
  })

  it('continues enforcing rate limits', async () => {
    mocks.config.mockResolvedValue({ isOpen: false })
    mocks.rateLimit.mockReturnValue(false)
    expect((await POST(request())).status).toBe(429)
  })
})
