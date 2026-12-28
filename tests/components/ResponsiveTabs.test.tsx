import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import MotionTabs from '@/components/ui/MotionTabs'

const tabs = [
  { key: 'all', label: 'All users' },
  { key: 'students', label: 'Students' },
  { key: 'instructors', label: 'Instructors' },
]

describe('responsive portal tabs', () => {
  it('moves keyboard focus and requests the selected tab', async () => {
    const onChange = vi.fn()
    render(
      <MotionTabs tabs={tabs} activeTab="all" onChange={onChange} ariaLabel="People management" />
    )
    const all = screen.getByRole('tab', { name: 'All users' })
    const students = screen.getByRole('tab', { name: 'Students' })
    expect(all).toHaveAttribute('tabindex', '0')
    expect(students).toHaveAttribute('tabindex', '-1')
    fireEvent.keyDown(all, { key: 'ArrowRight' })
    expect(students).toHaveFocus()
    await waitFor(() => expect(onChange).toHaveBeenCalledWith('students'))
  })

  it('honors the change guard for keyboard navigation', async () => {
    const onChange = vi.fn()
    const onBeforeChange = vi.fn().mockResolvedValue(false)
    render(
      <MotionTabs tabs={tabs} activeTab="all" onChange={onChange} onBeforeChange={onBeforeChange} />
    )
    fireEvent.keyDown(screen.getByRole('tab', { name: 'All users' }), { key: 'End' })
    await waitFor(() => expect(onBeforeChange).toHaveBeenCalledWith('instructors'))
    expect(onChange).not.toHaveBeenCalled()
    expect(screen.getByRole('tab', { name: 'All users' })).toHaveAttribute('aria-selected', 'true')
  })
})
