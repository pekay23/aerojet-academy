import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { DataTable } from '@/components/shared/DataTable'

interface Row {
  id: string
  name: string
  email: string
}

describe('DataTable', () => {
  const columns = [
    { key: 'name', header: 'Name' },
    { key: 'email', header: 'Email' },
  ]

  const data: Row[] = [
    { id: '1', name: 'Alice', email: 'alice@example.com' },
    { id: '2', name: 'Bob', email: 'bob@example.com' },
  ]

  it('renders rows with correct data', () => {
    render(<DataTable columns={columns} data={data} />)
    // The card and table layouts are both rendered and selected by CSS.
    expect(screen.getAllByText('Alice')).toHaveLength(2)
    expect(screen.getAllByText('Bob')).toHaveLength(2)
    expect(screen.getAllByText('alice@example.com')).toHaveLength(2)
    expect(screen.getAllByText('bob@example.com')).toHaveLength(2)
  })

  it('renders headers', () => {
    render(<DataTable columns={columns} data={data} />)
    expect(screen.getAllByText('Name')).toHaveLength(3)
    expect(screen.getAllByText('Email')).toHaveLength(3)
  })

  it('shows empty state when data is empty', () => {
    render(<DataTable columns={columns} data={[]} emptyMessage="No records" />)
    expect(screen.getByText('No records')).toBeInTheDocument()
  })

  it('shows default empty message', () => {
    render(<DataTable columns={columns} data={[]} />)
    expect(screen.getByText('No data found')).toBeInTheDocument()
  })

  it('renders skeletons when loading', () => {
    const { container } = render(<DataTable columns={columns} data={[]} loading />)
    const skeletons = container.querySelectorAll('.animate-pulse')
    expect(skeletons.length).toBe(5)
  })

  it('calls onRowClick when row is clicked', () => {
    const onRowClick = vi.fn()
    render(<DataTable columns={columns} data={data} onRowClick={onRowClick} />)
    fireEvent.click(screen.getAllByText('Alice').find((element) => element.closest('tr'))!)
    expect(onRowClick).toHaveBeenCalledWith(data[0])
  })

  it('opens details from the mobile card action', () => {
    const onRowClick = vi.fn()
    render(<DataTable columns={columns} data={data} onRowClick={onRowClick} />)
    fireEvent.click(screen.getAllByRole('button', { name: 'View details' })[0])
    expect(onRowClick).toHaveBeenCalledWith(data[0])
  })

  it('applies cursor-pointer when onRowClick is provided', () => {
    const { container } = render(<DataTable columns={columns} data={data} onRowClick={() => {}} />)
    const bodyRows = container.querySelectorAll('tbody tr')
    expect(bodyRows[0].getAttribute('class')).toContain('cursor-pointer')
  })
})
