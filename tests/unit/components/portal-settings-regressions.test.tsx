import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'

const mocks = vi.hoisted(() => ({
  setSectionDirty: vi.fn(),
  markDirty: vi.fn(),
  markClean: vi.fn(),
  refresh: vi.fn(),
}))

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: mocks.refresh, push: vi.fn() }) }))
vi.mock('@/app/staff/settings/_components/SettingsTabs', () => ({
  useSettingsDirty: () => ({ setSectionDirty: mocks.setSectionDirty }),
}))
vi.mock('@/hooks/useFormDirty', () => ({
  useFormDirty: () => ({ markDirty: mocks.markDirty, markClean: mocks.markClean }),
}))

import SettingsForm from '@/app/staff/settings/_components/SettingsForm'
import { StudentSearchInput } from '@/components/shared/StudentSearchInput'
import { PortalNavigationSearch } from '@/components/layouts/PortalNavigationSearch'

describe('settings dirty tracking', () => {
  it('tracks and clears changes to toggles and text fields', () => {
    render(
      <SettingsForm
        fields={[
          {
            key: 'enabled',
            label: 'Enabled setting',
            description: '',
            type: 'BOOLEAN',
            default: 'false',
          },
          { key: 'name', label: 'Name', description: '', type: 'STRING', default: 'Original' },
        ]}
        values={{}}
      />
    )
    const save = screen.getByRole('button', { name: 'Save Settings' }) as HTMLButtonElement
    const toggle = screen.getByRole('switch', { name: 'Enabled setting' })
    const name = screen.getByLabelText('Name') as HTMLInputElement
    expect(save.disabled).toBe(true)
    fireEvent.click(toggle)
    expect(save.disabled).toBe(false)
    fireEvent.click(toggle)
    expect(save.disabled).toBe(true)
    fireEvent.change(name, { target: { value: 'Changed' } })
    expect(save.disabled).toBe(false)
    fireEvent.change(name, { target: { value: 'Original' } })
    expect(save.disabled).toBe(true)
  })
})

describe('student selection reset', () => {
  it('accepts a changed controlled value and clears the selection on reset', () => {
    const onChange = vi.fn()
    const { rerender, container } = render(
      <StudentSearchInput value="student-1" onChange={onChange} />
    )
    expect(container.querySelector('svg.text-emerald-500')).not.toBeNull()
    rerender(<StudentSearchInput value="" onChange={onChange} />)
    expect(container.querySelector('svg.text-emerald-500')).toBeNull()
    rerender(<StudentSearchInput value="student-2" onChange={onChange} />)
    expect(container.querySelector('svg.text-emerald-500')).not.toBeNull()
  })
})

describe('portal search dialog', () => {
  it('clears the query when the dialog closes and reopens', () => {
    const props = { links: [], basePath: '/staff', onOpenChange: vi.fn() }
    const { rerender } = render(<PortalNavigationSearch {...props} open />)
    const input = screen.getByRole('textbox', { name: 'Search portal pages' }) as HTMLInputElement
    fireEvent.change(input, { target: { value: 'students' } })
    expect(input.value).toBe('students')
    rerender(<PortalNavigationSearch {...props} open={false} />)
    rerender(<PortalNavigationSearch {...props} open />)
    expect(
      (screen.getByRole('textbox', { name: 'Search portal pages' }) as HTMLInputElement).value
    ).toBe('')
  })
})
