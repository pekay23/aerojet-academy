import { test, expect } from '@playwright/test'
import { loginAs, getAdminCredentials } from './helpers/auth'

test.describe('Analytics Dashboard — Visual Verification', () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page, getAdminCredentials())
  })

  test('overview tab loads and renders correctly', async ({ page }) => {
    await page.goto('/staff/analytics')
    await expect(page.locator('h1')).toContainText('Analytics')

    const overview = page.getByRole('tabpanel', { name: 'Overview' })
    for (const name of ['Total Events', 'Active Users', 'Avg Events / User', 'Page Views']) {
      await expect(overview.getByRole('heading', { name, exact: true })).toBeVisible()
    }

    // Screenshot for visual verification
    await page.screenshot({ path: 'tests/e2e/screenshots/analytics-overview.png', fullPage: true })
  })

  test('funnels tab renders chart', async ({ page }) => {
    await page.goto('/staff/analytics?tab=funnels')
    await expect(page.getByRole('heading', { name: 'Funnel Analysis', exact: true })).toBeVisible({
      timeout: 10000,
    })

    // Verify funnel dropdown exists
    await expect(page.getByRole('combobox')).toHaveText('Registration')
    await expect(
      page.getByLabel('Horizontal bar chart showing users at each funnel step')
    ).toBeVisible()

    await page.screenshot({ path: 'tests/e2e/screenshots/analytics-funnels.png', fullPage: true })
  })

  test('retention tab renders cohort data', async ({ page }) => {
    await page.goto('/staff/analytics?tab=retention')
    await expect(page.getByRole('heading', { name: 'Cohort Retention', exact: true })).toBeVisible({
      timeout: 10000,
    })

    await page.screenshot({ path: 'tests/e2e/screenshots/analytics-retention.png', fullPage: true })
  })

  test('features tab shows adoption metrics', async ({ page }) => {
    await page.goto('/staff/analytics?tab=features')
    await expect(page.getByRole('heading', { name: 'Feature Adoption', exact: true })).toBeVisible({
      timeout: 10000,
    })

    // Check for feature buttons
    await expect(page.getByRole('button', { name: 'Registration', exact: true })).toBeVisible()

    await page.screenshot({ path: 'tests/e2e/screenshots/analytics-features.png', fullPage: true })
  })

  test('pageviews tab shows top pages table', async ({ page }) => {
    await page.goto('/staff/analytics?tab=pageviews')
    await expect(page.getByRole('heading', { name: 'Page Views', exact: true })).toBeVisible({
      timeout: 10000,
    })
    await expect(page.getByRole('heading', { name: /^Top Pages$/i })).toBeVisible()
    await expect(page.getByRole('tabpanel').getByRole('table')).toBeVisible()

    await page.screenshot({ path: 'tests/e2e/screenshots/analytics-pageviews.png', fullPage: true })
  })

  test('user journey tab renders input', async ({ page }) => {
    await page.goto('/staff/analytics?tab=journey')
    await expect(page.getByRole('heading', { name: 'User Journey', exact: true })).toBeVisible({
      timeout: 10000,
    })
    await expect(page.getByPlaceholder('Search students by name, email, or ID...')).toBeVisible()

    await page.screenshot({ path: 'tests/e2e/screenshots/analytics-journey.png', fullPage: true })
  })

  test('navigation between tabs works', async ({ page }) => {
    await page.goto('/staff/analytics')

    // Click on each tab and verify content
    const tabs = {
      Funnels: 'Funnel Analysis',
      Retention: 'Cohort Retention',
      Features: 'Feature Adoption',
      'Page Views': 'Page Views',
      Journey: 'User Journey',
    }
    for (const [name, heading] of Object.entries(tabs)) {
      await page.getByRole('tab', { name, exact: true }).click()
      const panel = page.getByRole('tabpanel', { name, exact: true })
      await expect(panel.getByRole('heading', { name: heading, exact: true })).toBeVisible()
    }

    await page.screenshot({ path: 'tests/e2e/screenshots/analytics-all-tabs.png', fullPage: true })
  })
})
