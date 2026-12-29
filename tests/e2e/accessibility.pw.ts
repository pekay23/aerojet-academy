import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
const origin = 'http://127.0.0.1:8787'
const targets: Record<string, string[]> = {
  public: ['/', '/login'],
  staff: ['/staff/users', '/staff/audit-logs', '/staff/admissions/shortlisting', '/staff/messages'],
  student: ['/student', '/student/exams', '/student/profile'],
  applicant: ['/applicant/dashboard', '/applicant/exam-bookings'],
  instructor: ['/instructor/dashboard', '/instructor/exams'],
  examiner: ['/examiner', '/examiner/results'],
}
test.skip(process.env.ACADEMY_TEST_STAGING === '1', 'Accessibility fixtures are local only')
for (const [role, paths] of Object.entries(targets))
  test(role + ' accessibility', async ({ browser, baseURL }) => {
    test.setTimeout(300000)
    expect(baseURL).toBe(origin)
    expect(process.env.ACADEMY_E2E_LOCAL_FIXTURE).toBe('1')
    const c = await browser.newContext({
      baseURL: origin,
      viewport: { width: 448, height: 854 },
      serviceWorkers: 'block',
    })
    await c.route('**/*', (r) =>
      new URL(r.request().url()).origin === origin ? r.continue() : r.fulfill({ status: 204 })
    )
    await c.routeWebSocket('**/*', (s) => s.close())
    if (role !== 'public') {
      const csrf = await c.request.get('/api/auth/csrf')
      const name = role[0].toUpperCase() + role.slice(1)
      await c.request.post('/api/auth/callback/credentials', {
        maxRedirects: 0,
        headers: { Origin: origin },
        form: {
          csrfToken: (await csrf.json()).csrfToken,
          email: role + '@test.aerojet.academy',
          password: name + 'Test123!',
          json: 'true',
        },
      })
    }
    for (const path of paths) {
      const p = await c.newPage()
      await p.goto(path, { waitUntil: 'domcontentloaded' })
      await p
        .locator('main')
        .first()
        .waitFor({ state: 'visible', timeout: 15000 })
        .catch(() => {})
      await p.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {})
      const result = await new AxeBuilder({ page: p })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect(
        result.violations.map((v) => ({ id: v.id, impact: v.impact, count: v.nodes.length })),
        path + ' accessibility'
      ).toEqual([])
      await p.close()
    }
    await c.close()
  })
