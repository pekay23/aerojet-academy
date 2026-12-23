import { test, expect } from '@playwright/test'
import { loginAsStudent, waitForDashboard } from './helpers/auth'

test.describe('Student Journey E2E', () => {
  test("applicant can register and a seeded student can log in", async ({ page }) => {
    await page.goto("/register")
    const uniqueEmail = `test.student.${Date.now()}@example.com`
    await page.getByLabel(/First Name/).fill("Test")
    await page.getByLabel(/Last Name/).fill("Student")
    await page.getByLabel(/Email Address/).fill(uniqueEmail)
    await page.getByLabel(/Date of Birth/).fill("1995-06-15")
    await page.getByPlaceholder("XX XXX XXXX").fill("551234567")
    await page.getByRole("combobox", { name: /Select Programme/ }).click()
    await page.getByRole("option", { name: "Examination Only" }).click()
    await page.getByRole("checkbox", { name: /Mandatory Payment Deadline/ }).check()
    const submitted = page.waitForResponse("**/api/public/register")
    await page.getByRole("button", { name: "Start Application" }).click()
    expect((await submitted).status()).toBe(201)
    await expect(page).toHaveURL(/\/register\?success=true/)
    await loginAsStudent(page)
    await expect(page.locator("body")).toContainText(/Dashboard|Welcome/i, { timeout: 30000 })
  })

  test('student login with seeded credentials reaches dashboard', async ({ page }) => {
    await loginAsStudent(page)
    await expect(page.url()).toContain('/student')
    await expect(page.locator('body')).toContainText(/Dashboard|Welcome/i, { timeout: 15000 })
  })

  test('student grades page renders table data', async ({ page }) => {
    await loginAsStudent(page)
    await page.goto('/student/grades')
    await waitForDashboard(page, 'My Grades')
    await expect(page.getByRole('heading', { name: 'My Grades' })).toBeVisible()
    await expect(
      page.locator('text=/Average Score|Assessments|Modules Completed/i').first()
    ).toBeVisible({ timeout: 15000 })
    await expect(page.locator('table, [class*="rounded-2xl"]').first()).toBeVisible({
      timeout: 15000,
    })
  })

  test('student grades page shows academic records or empty state', async ({ page }) => {
    await loginAsStudent(page)
    await page.goto('/student/grades')
    await waitForDashboard(page, 'My Grades')
    const hasGrades = page.locator('table tbody tr')
    const count = await hasGrades.count()
    if (count > 0) {
      await expect(hasGrades.first()).toContainText(/Pass|Fail|A|B|C|F/)
    } else {
      await expect(page.getByRole('heading', { name: 'No grades found' })).toBeVisible()
    }
  })

  test('student courses page renders course list', async ({ page }) => {
    await loginAsStudent(page)
    await page.goto('/student/courses')
    await waitForDashboard(page, 'My Courses')
    await expect(page.getByRole('heading', { name: 'My Courses' })).toBeVisible()
    await expect(page.locator('text=/Manage your active|Browse Course/i').first()).toBeVisible({
      timeout: 15000,
    })
  })

  test('student courses page shows enrollments or empty state', async ({ page }) => {
    await loginAsStudent(page)
    await page.goto('/student/courses')
    await waitForDashboard(page, 'My Courses')
    const hasCourses = page.locator('a[href*="/student/courses/"]')
    const count = await hasCourses.count()
    if (count > 0) {
      await expect(hasCourses.first()).toBeVisible()
    } else {
      await expect(page.getByRole('heading', { name: 'Not enrolled in any courses' })).toBeVisible()
    }
  })

  test('unauthenticated user is redirected from student grades', async ({ page }) => {
    await page.goto('/student/grades')
    await expect(page).toHaveURL(/\/login/, { timeout: 10000 })
  })

  test('unauthenticated user is redirected from student courses', async ({ page }) => {
    await page.goto('/student/courses')
    await expect(page).toHaveURL(/\/login/, { timeout: 10000 })
  })
})
