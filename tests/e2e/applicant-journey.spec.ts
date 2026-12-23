import { test, expect } from '@playwright/test'
import { loginAs, loginAsApplicant, getApplicantCredentials } from './helpers/auth'

test.describe('Applicant Critical Journey', () => {
  test('registration page loads with form fields', async ({ page }) => {
    await page.goto('/register')
    await expect(page.getByRole('heading', { name: 'Start Your Journey' })).toBeVisible()
    for (const name of [/First Name/, /Last Name/, /Email Address/, /Date of Birth/]) {
      await expect(page.getByRole('textbox', { name })).toBeVisible()
    }
    await expect(page.getByRole('combobox', { name: /Nationality/ })).toHaveText(/Ghanaian/)
    await expect(page.getByRole('combobox', { name: /Select Programme/ })).toBeVisible()
    await expect(page.getByRole('textbox', { name: 'XX XXX XXXX' })).toBeVisible()
    await expect(page.getByRole('checkbox', { name: /Mandatory Payment Deadline/ })).toBeVisible()
  })

  test('registration form submits successfully with valid data', async ({ page }) => {
    await page.goto('/register')
    const uniqueEmail = `test.applicant.${Date.now()}@example.com`
    await page.getByLabel(/First Name/).fill('Playwright')
    await page.getByLabel(/Last Name/).fill('Applicant')
    await page.getByLabel(/Email Address/).fill(uniqueEmail)
    await page.getByLabel(/Date of Birth/).fill('1995-06-15')
    await page.getByPlaceholder('XX XXX XXXX').fill('551234567')
    await page.getByRole('combobox', { name: /Select Programme/ }).click()
    await page.getByRole('option', { name: 'Examination Only' }).click()
    await page.getByRole('checkbox', { name: /Mandatory Payment Deadline/ }).check()
    const submitted = page.waitForResponse('**/api/public/register')
    await page.getByRole('button', { name: 'Start Application' }).click()
    expect((await submitted).status()).toBe(201)
    await expect(page).toHaveURL(/register\?success=true/)
  })

  test('registration form rejects empty required fields', async ({ page }) => {
    await page.goto('/register')
    const email = page.getByRole('textbox', { name: /Email Address/ })
    await expect(email).toHaveCount(1)
    await email.focus()
    await email.blur()
    await expect(email).toHaveAttribute('aria-invalid', 'true')
    await expect(page.getByText('Invalid email address', { exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Start Application' })).toBeDisabled()
  })

  test('applicant can sign in and reach the dashboard', async ({ page }) => {
    await loginAsApplicant(page)
    await page.goto('/applicant')
    await expect(page.getByRole('heading', { name: /Welcome/i, level: 1 })).toBeVisible()
    await expect(page.locator('body')).toContainText(/Application Status/i)
  })

  test('applicant profile shows signed-in user email', async ({ page }) => {
    const creds = getApplicantCredentials()
    await loginAsApplicant(page)
    await page.goto('/applicant/profile')
    await expect(page.getByRole('main').getByText(creds.email, { exact: true })).toBeVisible()
  })

  test('payment upload step is reachable with bank details', async ({ page }) => {
    // The paid applicant sees confirmation instead of the bank transfer form.
    await loginAs(page, {
      email: process.env.E2E_UNPAID_EMAIL || 'unpaid@test.aerojet.academy',
      password: process.env.E2E_UNPAID_PASSWORD || 'UnpaidTest123!',
    })
    await page.goto('/applicant/application/payment')
    await expect(page.getByRole('heading', { name: 'Upload Payment Proof' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Bank Transfer Details' })).toBeVisible()
    await expect(page.getByRole('main').getByText('Account Number', { exact: true })).toBeVisible()
  })

  test('pathway selection step is reachable with programme list', async ({ page }) => {
    await loginAsApplicant(page)
    await page.goto('/applicant/pathway')
    await expect(page.locator('h1, h2').first()).toBeVisible()
    await expect(page.locator('body')).toContainText(/Pathway|Enrollment|Programme/i)
    await expect(page.locator('text=/Examination Only|EASA Part-66/i').first()).toBeVisible({
      timeout: 10000,
    })
  })

  test('exam booking flow exposes packages and pools', async ({ page }) => {
    await loginAsApplicant(page)
    await page.goto('/applicant/exam-only')
    await expect(page.getByRole('heading', { name: /Exam Only Pathway/i, level: 1 })).toBeVisible()
    await expect(page.locator('body')).toContainText(/Exam Packages|Exam Bookings/i)
  })

  test('exam booking detail view renders for a valid pool', async ({ page }) => {
    await loginAsApplicant(page)
    await page.goto('/applicant/exam-bookings')
    await expect(page.getByRole('heading', { name: /Exam Bookings/i, level: 1 })).toBeVisible()
    const firstPool = page.locator('a[href*="/applicant/exam-bookings/"]').first()
    if (await firstPool.count()) {
      await firstPool.click()
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    }
  })

  test('course catalogue -> course detail navigation', async ({ page }) => {
    await loginAsApplicant(page)
    await page.goto('/applicant/courses')
    await expect(
      page.getByRole('heading', { name: /Course Catalogue|Browse Courses/i, level: 1 })
    ).toBeVisible()
    const firstCourse = page.locator('a[href*="/applicant/courses/"]').first()
    if (await firstCourse.count()) {
      await firstCourse.click()
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    }
  })
})
