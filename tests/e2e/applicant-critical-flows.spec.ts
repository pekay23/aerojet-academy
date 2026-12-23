import { test, expect } from '@playwright/test'
import { loginAsApplicant } from './helpers/auth'

/**
 * Critical Applicant Flow E2E Tests
 *
 * Covers:
 * 1. Login → Dashboard → Navigation
 * 2. Course catalogue browsing
 * 3. Exam bookings page
 * 4. Aptitude test landing
 */

test.describe('Applicant Portal Critical Flows', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsApplicant(page)
  })

  test('dashboard loads and shows status', async ({ page }) => {
    await page.goto('/applicant')
    await expect(page.getByRole('heading', { name: /Welcome/i, level: 1 })).toBeVisible()
    await expect(page.locator('body')).toContainText(/Application Status/i)
  })

  test('navigation links are accessible', async ({ page }) => {
    await page.goto('/applicant')
    await expect(page.getByRole('link', { name: 'My Application', exact: true })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Notifications', exact: true })).toBeVisible()
  })

  test('courses page loads', async ({ page }) => {
    await page.goto('/applicant/courses')
    await expect(
      page.getByRole('heading', { name: /Course Catalogue|Browse Courses/i, level: 1 })
    ).toBeVisible()
  })

  test('exam bookings page loads', async ({ page }) => {
    await page.goto('/applicant/exam-bookings')
    await expect(page.getByRole('heading', { name: /Exam Bookings/i, level: 1 })).toBeVisible()
  })

  test('aptitude test landing loads', async ({ page }) => {
    await page.goto('/applicant/application/aptitude-test')
    await expect(page.getByRole('heading', { name: /^Aptitude Test( Completed)?$/i })).toBeVisible()
  })

  test('notifications page loads', async ({ page }) => {
    await page.goto('/applicant/notifications')
    await expect(page.getByRole('heading', { name: /Notifications/i, level: 1 })).toBeVisible()
  })

  test('profile page loads', async ({ page }) => {
    await page.goto('/applicant/profile')
    await expect(page.getByRole('heading', { name: /My Profile/i, level: 1 })).toBeVisible()
  })
})
