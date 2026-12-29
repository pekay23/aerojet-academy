import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import {
  StaffPermissionProvider,
  useStaffPermission,
} from '@/app/staff/_components/StaffPermissionContext'

function ApprovalAction() {
  return useStaffPermission('APPROVE_PAYMENTS') ? <button>Approve</button> : <p>Read only</p>
}

describe('staff permission display', () => {
  it('defaults to read-only without a provider', () => {
    render(<ApprovalAction />)
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument()
    expect(screen.getByText('Read only')).toBeInTheDocument()
  })

  it('honours individual grants', () => {
    render(
      <StaffPermissionProvider unrestricted={false} permissions={['APPROVE_PAYMENTS']}>
        <ApprovalAction />
      </StaffPermissionProvider>
    )
    expect(screen.getByRole('button', { name: 'Approve' })).toBeInTheDocument()
  })

  it('allows administrators without explicit grants', () => {
    render(
      <StaffPermissionProvider unrestricted permissions={[]}>
        <ApprovalAction />
      </StaffPermissionProvider>
    )
    expect(screen.getByRole('button', { name: 'Approve' })).toBeInTheDocument()
  })

  it('does not treat unrelated grants as approval', () => {
    render(
      <StaffPermissionProvider unrestricted={false} permissions={['MANAGE_USERS']}>
        <ApprovalAction />
      </StaffPermissionProvider>
    )
    expect(screen.getByText('Read only')).toBeInTheDocument()
  })
})

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }))

import PaymentApprovalCard from '@/app/staff/_components/PaymentApprovalCard'

const payment = {
  id: 'fixture-payment',
  amount: 100,
  paymentMethod: 'BANK_TRANSFER',
  createdAt: '2026-01-01T00:00:00Z',
  user: { id: 'fixture-user', email: 'student@test.aerojet.academy' },
}

describe('payment approval card', () => {
  it('explains read-only access without offering approval', () => {
    render(<PaymentApprovalCard payment={payment} />)
    expect(screen.getByText(/read-only access/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument()
  })

  it('offers approval to a staff member with the grant', () => {
    render(
      <StaffPermissionProvider unrestricted={false} permissions={['APPROVE_PAYMENTS']}>
        <PaymentApprovalCard payment={payment} />
      </StaffPermissionProvider>
    )
    expect(screen.getByRole('button', { name: 'Approve' })).toBeInTheDocument()
  })
})
