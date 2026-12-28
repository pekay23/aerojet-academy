import { describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { ConfirmationProvider } from '@/components/shared/ConfirmationProvider'
import { confirmAction, requestInput } from '@/lib/ui/confirm-action'
import { PortalNavigationSearch } from '@/components/layouts/PortalNavigationSearch'

const push = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))

describe('portal interaction patterns', () => {
  it('resolves confirmations and cancels input without performing the action', async () => {
    render(<ConfirmationProvider />)
    let result!: Promise<boolean>
    act(() => {
      result = confirmAction('Delete this record?')
    })
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
    await expect(result).resolves.toBe(true)
    let input!: Promise<string | null>
    act(() => {
      input = requestInput('Enter a reason')
    })
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    await expect(input).resolves.toBeNull()
  })

  it('returns entered details and preserves the default value', async () => {
    render(<ConfirmationProvider />)
    let result!: Promise<string | null>
    act(() => {
      result = requestInput('URL', 'https://example.com')
    })
    const input = screen.getByRole('textbox', { name: 'URL' })
    expect(input).toHaveValue('https://example.com')
    fireEvent.change(input, { target: { value: '/help' } })
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
    await expect(result).resolves.toBe('/help')
  })

  it('searches only supplied portal links and supports keyboard selection', async () => {
    const close = vi.fn()
    render(
      <PortalNavigationSearch
        open
        onOpenChange={close}
        basePath="/staff"
        links={[
          { type: 'header', label: 'Admissions' },
          { label: 'People', href: '/users' },
          { label: 'Shortlisting', href: '/admissions/shortlisting' },
        ]}
      />
    )
    const search = screen.getByRole('textbox', { name: 'Search portal pages' })
    fireEvent.change(search, { target: { value: 'shortlist' } })
    expect(screen.queryByRole('button', { name: /People/ })).not.toBeInTheDocument()
    fireEvent.keyDown(search, { key: 'Enter' })
    await waitFor(() => expect(push).toHaveBeenCalledWith('/staff/admissions/shortlisting'))
    expect(close).toHaveBeenCalledWith(false)
  })
})
