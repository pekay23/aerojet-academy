import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import BreadcrumbNav from '@/components/layouts/BreadcrumbNav'

const pathname = vi.hoisted(() => ({ value: '' }))
vi.mock('next/navigation', () => ({ usePathname: () => pathname.value }))
vi.mock('next/link', () => ({
  default: ({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) => (
    <a href={href} className={className}>{children}</a>
  ),
}))

describe('portal breadcrumbs', () => {
  beforeEach(() => { pathname.value = '/staff/academic/scheduling' })

  it('renders route folders without links when they have no page', () => {
    render(<BreadcrumbNav />)
    expect(screen.getByText('Academic').closest('a')).toBeNull()
    expect(screen.getByRole('link', { name: 'Staff Dashboard' })).toHaveAttribute('href', '/staff')
    expect(screen.getByText('Scheduling').closest('a')).toBeNull()
  })

  it('links to existing parent pages', () => {
    pathname.value = '/staff/exams/internal/operations'
    render(<BreadcrumbNav />)
    expect(screen.getByRole('link', { name: 'Exams' })).toHaveAttribute('href', '/staff/exams')
    expect(screen.getByRole('link', { name: 'Internal' })).toHaveAttribute('href', '/staff/exams/internal')
    expect(screen.getByText('Operations').closest('a')).toBeNull()
  })

  it('keeps applicant application folders non-interactive', () => {
    pathname.value = '/applicant/application/documents'
    render(<BreadcrumbNav />)
    expect(screen.getByText('Application').closest('a')).toBeNull()
  })
})
