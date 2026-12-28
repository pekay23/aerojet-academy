import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  session: vi.fn(),
  userFindUnique: vi.fn(),
  redirect: vi.fn(),
  serialize: vi.fn(),
}))

vi.mock('@/lib/auth/helpers', () => ({ getAuthSession: mocks.session }))
vi.mock('@/lib/auth/redirect-to-login', () => ({ redirectToLogin: mocks.redirect }))
vi.mock('@/lib/prisma/client', () => ({
  prismaUnfiltered: { user: { findUnique: mocks.userFindUnique } },
  default: { user: { findUnique: () => { throw new Error('Filtered client must not be used') } } },
}))
vi.mock('@/lib/student/serialization', () => ({ serializeUserProfile: mocks.serialize }))
vi.mock('@/app/student/profile/_components/ProfileForm', () => ({ default: () => null }))
vi.mock('@/app/student/profile/_components/ProfileTabs', () => ({ default: () => null }))
vi.mock('@/app/student/profile/_components/SettingsForm', () => ({ default: () => null }))
vi.mock('@/components/shared/ChangePasswordForm', () => ({ default: () => null }))
vi.mock('@/app/staff/settings/_components/PasskeySettings', () => ({ PasskeySettings: () => null }))

import ProfilePage from '@/app/student/profile/page'

async function renderTab(tab: string) {
  const page = await ProfilePage({ searchParams: Promise.resolve({ tab }) })
  const child = (page as any).props.children
  return child.type()
}

beforeEach(() => {
  vi.resetAllMocks()
  mocks.redirect.mockRejectedValue(new Error('redirect to login'))
})

describe('student profile page authorization', () => {
  it.each(['info', 'settings'])('reads only the authenticated student using the unfiltered client (%s)', async (tab) => {
    mocks.session.mockResolvedValue({ user: { id: 'fixture-student', role: 'STUDENT' } })
    mocks.userFindUnique.mockResolvedValue({ id: 'fixture-student', settings: {} })
    mocks.serialize.mockReturnValue({})
    await renderTab(tab)
    expect(mocks.userFindUnique).toHaveBeenCalledOnce()
    expect(mocks.userFindUnique).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'fixture-student' } }))
  })

  it.each(['info', 'settings'])('rejects other roles before reading data (%s)', async (tab) => {
    mocks.session.mockResolvedValue({ user: { id: 'fixture-other', role: 'APPLICANT' } })
    await expect(renderTab(tab)).rejects.toThrow('redirect to login')
    expect(mocks.userFindUnique).not.toHaveBeenCalled()
  })

  it.each(['info', 'settings'])('rejects missing sessions before reading data (%s)', async (tab) => {
    mocks.session.mockResolvedValue(null)
    await expect(renderTab(tab)).rejects.toThrow('redirect to login')
    expect(mocks.userFindUnique).not.toHaveBeenCalled()
  })
})
