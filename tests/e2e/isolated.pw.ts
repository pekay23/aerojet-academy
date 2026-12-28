import { expect, test } from '@playwright/test'

for (const width of [320, 448, 1280]) {
  test(`staff conversations and student profiles fit ${width}px`, async ({
    page,
    baseURL,
  }, testInfo) => {
    test.skip(process.env.ACADEMY_TEST_STAGING === '1', 'Uses the local synthetic message fixture')
    await page.setViewportSize({ width, height: 854 })
    const csrf = await page.request.get('/api/auth/csrf')
    const login = await page.request.post('/api/auth/callback/credentials', {
      headers: { Origin: baseURL! },
      form: {
        csrfToken: (await csrf.json()).csrfToken,
        email: 'admin@test.aerojet.academy',
        password: 'AdminTest123!',
        json: 'true',
      },
    })
    expect(login.status()).toBe(200)
    const fitsViewport = async () => {
      await expect
        .poll(() =>
          page.evaluate(
            () => document.documentElement.scrollWidth <= document.documentElement.clientWidth
          )
        )
        .toBe(true)
    }

    await page.goto('/staff/messages')
    const conversation = page.getByRole('button', { name: /Staff Fixture.*Layout fixture subject/ })
    await expect(conversation).toBeVisible()
    await expect(conversation.getByText('Layout fixture subject')).toBeVisible()
    await fitsViewport()
    if (width === 448) await page.screenshot({ path: testInfo.outputPath('messages-mobile.png') })
    const nameBox = await conversation.getByText('Staff Fixture', { exact: true }).boundingBox()
    const roleBox = await conversation.getByText('STAFF', { exact: true }).boundingBox()
    expect(nameBox).not.toBeNull()
    expect(roleBox).not.toBeNull()
    expect(nameBox!.y + nameBox!.height).toBeLessThanOrEqual(roleBox!.y)
    await conversation.click()
    await expect(conversation).toHaveAttribute('aria-expanded', 'true')
    await expect(
      page.getByText('A conversation preview for the mobile layout.').last()
    ).toBeVisible()
    await fitsViewport()

    await page.goto('/staff/users?tab=students')
    await page.getByText('Student Fixture', { exact: true }).first().click()
    await expect(page.getByRole('tab', { name: 'Overview' })).toBeVisible()
    await fitsViewport()
    if (width === 448)
      await page.screenshot({ path: testInfo.outputPath('student-panel-mobile.png') })
    await page.getByRole('link', { name: 'Full Profile' }).click()
    await expect(page.getByRole('heading', { name: 'Student Fixture', level: 1 })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Profile' })).toBeVisible()
    await expect(
      page.getByText('student@test.aerojet.academy', { exact: true }).filter({ visible: true })
    ).toBeVisible()
    await fitsViewport()
    if (width === 448)
      await page.screenshot({ path: testInfo.outputPath('student-profile-mobile.png') })
    await page.getByRole('tab', { name: 'Academic' }).click()
    await expect(page.getByRole('tab', { name: 'Academic' })).toHaveAttribute(
      'aria-selected',
      'true'
    )
    await fitsViewport()
  })
}

for (const [name, path, heading] of [
  ['Staff', '/staff/dashboard', 'Course Revenue Overview'],
  ['Student', '/student', 'Flexible Courses'],
  ['Applicant', '/applicant/dashboard', 'Application Status'],
  ['Instructor', '/instructor/dashboard', 'Academy Activity'],
  ['Examiner', '/examiner', 'Examiner Hub'],
]) {
  test(name + ' credentials, session and portal response', async ({ page, baseURL }) => {
    const request = page.request
    const headers: Record<string, string> = {}
    if (baseURL === 'https://aerojet-academy-staging.mazisiparkes.workers.dev') {
      headers['x-academy-staging'] = process.env.STAGING_TOKEN!
    }
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text().slice(0, 250))
    })
    page.on('response', (response) => {
      if (response.status() >= 400)
        errors.push(response.status() + ' ' + new URL(response.url()).pathname)
    })
    await page.route('**/*', (route) =>
      new URL(route.request().url()).origin === baseURL
        ? route.continue({ headers: { ...route.request().headers(), ...headers } })
        : route.fulfill({ status: 204 })
    )
    await page.routeWebSocket('**/*', (socket) => socket.close())
    const local = { maxRedirects: 0, headers }
    const csrf = await request.get('/api/auth/csrf', local)
    expect(csrf.status()).toBe(200)
    const email = name.toLowerCase() + '@test.aerojet.academy'
    const login = await request.post('/api/auth/callback/credentials', {
      ...local,
      headers: { ...headers, Origin: baseURL! },
      form: {
        csrfToken: (await csrf.json()).csrfToken,
        email,
        password: name + 'Test123!',
        json: 'true',
        callbackUrl: baseURL + path,
      },
    })
    expect(login.status()).toBe(200)
    const session = await request.get('/api/auth/session', local)
    expect(await session.json()).toMatchObject({ user: { email, role: name.toUpperCase() } })
    if (name === 'Staff') {
      for (const type of ['transcript', 'certificate', 'invoice', 'financial-report']) {
        const sample = await request.post('/api/pdf/test-template', { ...local, data: { type } })
        expect(sample.status(), type).toBe(200)
        expect(sample.headers()['content-type']).toContain('application/pdf')
        expect((await sample.body()).subarray(0, 5).toString()).toBe('%PDF-')
      }
    }
    if (name === 'Applicant') {
      expect((await request.get('/api/pdf/test-template?type=certificate', local)).status()).toBe(
        403
      )
      expect(
        (
          await request.post('/api/pdf/test-template', { ...local, data: { type: 'certificate' } })
        ).status()
      ).toBe(403)
      const medical = await request.get('/api/applicant/medical', local)
      expect(medical.status()).toBe(404) // Fixture user has no application record.
    }
    const response = await page.goto(path)
    expect(response?.status()).toBe(200)
    await page.waitForLoadState('networkidle')
    await expect(page.getByRole('heading', { name: heading })).toBeVisible()
    expect(errors).toEqual([])
    expect(page.url()).toBe(baseURL + path)
    await expect(page.locator('body')).not.toContainText(
      /digest:|application error|something went wrong/i
    )
    expect(await response!.text()).not.toMatch(
      /NEXT_REDIRECT|NEXT_HTTP_ERROR_FALLBACK|Application error:|\\?"digest\\?":/
    )
  })
}

test('public unknown certificate and unauthenticated medical route are safe', async ({
  page,
  baseURL,
}) => {
  const headers: Record<string, string> = {}
  if (baseURL === 'https://aerojet-academy-staging.mazisiparkes.workers.dev')
    headers['x-academy-staging'] = process.env.STAGING_TOKEN!
  await page.route('**/*', (route) =>
    new URL(route.request().url()).origin === baseURL
      ? route.continue({ headers: { ...route.request().headers(), ...headers } })
      : route.fulfill({ status: 204 })
  )
  const result = await page.request.get('/api/certificates/verify/NONEXISTENT-0001', { headers })
  expect(result.status()).toBe(404)
  expect(
    (await page.request.get('/api/pdf/test-template?type=certificate', { headers })).status()
  ).toBe(401)
  expect(
    (
      await page.request.post('/api/pdf/test-template', { headers, data: { type: 'certificate' } })
    ).status()
  ).toBe(401)
  const medical = await page.request.get('/api/applicant/medical', { headers })
  expect(medical.status()).toBe(401)
  const pageResponse = await page.goto('/verify/NONEXISTENT-0001')
  // Next.js streaming may send 200 before its not-found boundary resolves.
  expect([200, 404]).toContain(pageResponse?.status())
  await expect(page.getByRole('heading', { name: 'Certificate Not Found' })).toBeVisible()
  await expect
    .poll(() => page.locator('meta[name=robots][content*=noindex]').count())
    .toBeGreaterThan(0)
})

test('public homepage and login render with their actual assets', async ({
  page,
  baseURL,
}, testInfo) => {
  const headers: Record<string, string> = {}
  if (baseURL === 'https://aerojet-academy-staging.mazisiparkes.workers.dev') {
    headers['x-academy-staging'] = process.env.STAGING_TOKEN!
    expect((await page.request.get('/', { maxRedirects: 0 })).status()).toBe(404)
  }
  const assets = new Set<string>()
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('response', (response) => {
    if (new URL(response.url()).origin !== baseURL) return
    if (response.status() >= 400)
      errors.push(`${response.status()} ${new URL(response.url()).pathname}`)
    if (response.ok() && /\.(?:js|css|webp)(?:\?|$)/.test(response.url()))
      assets.add(response.url())
  })
  await page.route('**/*', (route) =>
    new URL(route.request().url()).origin === baseURL
      ? route.continue({ headers: { ...route.request().headers(), ...headers } })
      : route.fulfill({ status: 204 })
  )
  await page.routeWebSocket('**/*', (socket) => socket.close())
  const home = await page.goto('/')
  expect(home?.status()).toBe(200)
  await expect(page).toHaveTitle(/Aerojet/i)
  await expect(
    page.getByRole('heading', { name: 'Building the Future of African Aviation' })
  ).toBeVisible()
  await expect(
    page.getByRole('region', { name: 'Hero image slideshow' }).getByRole('heading', { level: 1 })
  ).toBeVisible()
  await expect
    .poll(() =>
      page
        .locator('img[alt="Aerojet Academy background"]')
        .evaluateAll((imgs) => imgs.some((img) => (img as HTMLImageElement).naturalWidth > 0))
    )
    .toBe(true)
  await expect.poll(() => [...assets].some((url) => /\.css(?:\?|$)/.test(url))).toBe(true)
  await expect.poll(() => [...assets].some((url) => /\.js(?:\?|$)/.test(url))).toBe(true)
  await expect(page.locator('body')).not.toContainText(
    /application error|digest:|something went wrong/i
  )
  await page.screenshot({ path: testInfo.outputPath('homepage.png'), fullPage: false })
  const login = await page.goto('/login')
  expect(login?.status()).toBe(200)
  await expect(page).toHaveTitle(/Sign In/i)
  await expect(page.getByRole('button', { name: 'Sign In', exact: true })).toBeVisible()
  await expect(page.locator('#email')).toBeVisible()
  await expect(page.locator('#password')).toBeVisible()
  expect(errors).toEqual([])
})
