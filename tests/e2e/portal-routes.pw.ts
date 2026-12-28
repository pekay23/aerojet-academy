import { expect, test, type BrowserContext } from '@playwright/test'

// This suite is deliberately local-only. The runner uses a hard-coded loopback
// PostgreSQL database, seeds synthetic accounts, and starts a local Worker.
const ORIGIN = 'http://127.0.0.1:8787'
const routes = {
  Public: ['/', '/login', '/register', '/forgot-password', '/about', '/courses'],
  Admin: ['/staff/admin/permissions', '/staff/settings/retention'],
  Staff: [
    '/staff/dashboard', '/staff/users', '/staff/admissions', '/staff/admissions/shortlisting',
    '/staff/audit-logs', '/staff/messages', '/staff/exams', '/staff/finance', '/staff/settings',
    '/staff/reports/overview', '/staff/reports/enrollment', '/staff/reports/exams', '/staff/reports/pools',
    '/staff/admin/permissions', '/staff/settings/retention',
  ],
  Student: [
    '/student', '/student/courses', '/student/grades', '/student/exams', '/student/profile',
    '/student/messages', '/student/invoices', '/student/documents',
    '/student/academic-calendar', '/student/ambassador', '/student/attendance', '/student/certificates',
    '/student/courses/enroll', '/student/license-progress', '/student/ojt', '/student/transcript',
    '/student/wallet', '/student/exams?tab=bookings', '/student/exams?tab=book', '/student/exams?tab=resit',
  ],
  Applicant: [
    '/applicant/dashboard', '/applicant/courses', '/applicant/pathway', '/applicant/profile',
    '/applicant/messages', '/applicant/exam-bookings',
    '/applicant/application/documents', '/applicant/application/medical',
  ],
  Instructor: [
    '/instructor/dashboard', '/instructor/students', '/instructor/classes', '/instructor/exams',
    '/instructor/grading', '/instructor/messages', '/instructor/profile',
  ],
  Examiner: [
    '/examiner', '/examiner/results', '/examiner/compliance', '/examiner/schedule',
    '/examiner/messages', '/examiner/availability',
  ],
} as const

test.skip(process.env.ACADEMY_TEST_STAGING === '1', 'Synthetic route sweep is local only')

for (const [role, paths] of Object.entries(routes)) {
  test.describe(role + ' route coverage', () => {
    let context: BrowserContext

    test.beforeAll(async ({ browser, baseURL }) => {
      // Fail before making any requests if this is not the isolated runner.
      expect(process.env.ACADEMY_E2E_LOCAL_FIXTURE, 'Run through scripts/cloudflare-test.mjs').toBe('1')
      expect(baseURL, 'Only the isolated loopback Worker is allowed').toBe(ORIGIN)
      context = await browser.newContext({
        baseURL: ORIGIN, viewport: { width: 448, height: 854 }, serviceWorkers: 'block',
      })
      // Keep browser traffic within the local Worker. External assets and analytics
      // are deliberately suppressed in this synthetic environment.
      await context.route('**/*', async (route) => {
        const url = new URL(route.request().url())
        if (url.origin !== ORIGIN) return route.fulfill({ status: 204 })
        return route.continue()
      })
      await context.routeWebSocket('**/*', (socket) => socket.close())

      if (role !== 'Public') {
        const csrf = await context.request.get('/api/auth/csrf', { maxRedirects: 0 })
        expect(csrf.status()).toBe(200)
        const login = await context.request.post('/api/auth/callback/credentials', {
          maxRedirects: 0,
          headers: { Origin: ORIGIN },
          form: {
            csrfToken: (await csrf.json()).csrfToken,
            email: role.toLowerCase() + '@test.aerojet.academy',
            password: role + 'Test123!',
            json: 'true',
          },
        })
        expect(login.status()).toBe(200)
        const session = await context.request.get('/api/auth/session', { maxRedirects: 0 })
        expect(session.status()).toBe(200)
        expect(await session.json()).toMatchObject({
          user: { email: role.toLowerCase() + '@test.aerojet.academy', role: role.toUpperCase() },
        })
      }
    })

    test.afterAll(async () => { await context?.close() })

    for (const path of paths) {
      test(path, async () => {
        const page = await context.newPage()
        const issues: string[] = []
        page.on('pageerror', (error) => issues.push('pageerror: ' + error.name))
        page.on('console', (message) => {
          if (message.type() === 'error') issues.push('console error')
        })
        page.on('response', (response) => {
          const url = new URL(response.url())
          if (url.origin === ORIGIN && response.status() >= 400)
            issues.push(response.status() + ' ' + url.pathname)
        })
        page.on('requestfailed', (request) => {
          const url = new URL(request.url())
          if (url.origin === ORIGIN && request.failure()?.errorText !== 'net::ERR_ABORTED')
            issues.push('request failed ' + url.pathname)
        })
        try {
          const response = await page.goto(path, { waitUntil: 'domcontentloaded' })
          expect(response?.status()).toBe(200)
          const expectedPath = role === 'Staff' && ['/staff/admin/permissions', '/staff/settings/retention'].includes(path)
            ? '/staff/dashboard' : path === '/student/invoices' ? '/student/wallet' : new URL(path, ORIGIN).pathname
          await expect.poll(() => new URL(page.url()).pathname).toBe(expectedPath)
          const main = page.getByRole('main')
          await expect(main).toBeVisible()
          await expect(main).toHaveAttribute('id', 'main-content')
          // Avoid accepting an empty shell or a loading/error boundary.
          await expect.poll(async () => (await main.innerText()).trim().length).toBeGreaterThan(20)
          await page.waitForLoadState('networkidle', { timeout: 15000 })
          await expect(main).not.toContainText(
            /application error|something went wrong|system disturbance|internal server error|unable to load|digest:/i
          )
          await expect.poll(() => page.evaluate(() =>
            document.documentElement.scrollWidth <= document.documentElement.clientWidth
          )).toBe(true)
          expect(issues, path + ' browser errors').toEqual([])
        } finally {
          await page.close()
        }
      })
    }
  })
}
