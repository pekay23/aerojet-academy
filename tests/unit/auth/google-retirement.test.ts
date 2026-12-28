import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

const originalEnv = { ...process.env }

afterEach(() => {
  process.env = { ...originalEnv }
  vi.resetModules()
  vi.clearAllMocks()
})

describe('Google OAuth retirement', () => {
  it('accepts the required runtime configuration without Google credentials', async () => {
    process.env = {
      ...process.env,
      DATABASE_URL: 'postgresql://test:test@example.com/test',
      NEXTAUTH_URL: 'http://localhost:3000',
      NEXTAUTH_SECRET: 'synthetic-nextauth-secret',
      UPLOADTHING_SECRET: 'synthetic-uploadthing-secret',
      UPLOADTHING_APP_ID: 'synthetic-uploadthing-app',
      RESEND_API_KEY: 're_synthetic-test-key',
      NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
    }
    delete process.env.GOOGLE_CLIENT_ID
    delete process.env.GOOGLE_CLIENT_SECRET

    const { env } = await import('@/lib/env')

    expect(env.NEXTAUTH_URL).toBe('http://localhost:3000')
    expect(process.env.GOOGLE_CLIENT_ID).toBeUndefined()
    expect(process.env.GOOGLE_CLIENT_SECRET).toBeUndefined()
  })

  it('keeps credentials as the only configured NextAuth provider', async () => {
    vi.mock('@/lib/prisma/db-base', () => ({ prismaBase: {} }))
    vi.mock('@/lib/auth/helpers', () => ({ verifyPassword: vi.fn() }))
    vi.mock('@/lib/audit/logger', () => ({ createAuditLog: vi.fn() }))

    const { authOptions } = await import('@/lib/auth/auth-options')

    expect(authOptions.providers).toHaveLength(1)
    expect(authOptions.providers[0].id).toBe('credentials')
  })
})
