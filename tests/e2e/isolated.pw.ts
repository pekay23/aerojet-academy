import { expect, test } from '@playwright/test'
import pg from 'pg'

// Used only by local synthetic fixture tests, never by hosted staging.
async function hasLinkedReply(target: string, body: string) {
  const db = new pg.Client({
    connectionString: 'postgresql://academy_e2e:local-only@127.0.0.1:55482/academy_e2e?sslmode=disable',
  })
  await db.connect()
  try {
    const result = await db.query(
      'SELECT EXISTS (SELECT 1 FROM messages WHERE "replyToId" = $1 AND body = $2) AS linked',
      [target, body]
    )
    return result.rows[0].linked as boolean
  } finally {
    await db.end()
  }
}

async function isSyntheticMessageRead() {
  const db = new pg.Client({
    connectionString: 'postgresql://academy_e2e:local-only@127.0.0.1:55482/academy_e2e?sslmode=disable',
  })
  await db.connect()
  try {
    const result = await db.query('SELECT "isRead" FROM messages WHERE id = $1', ['student-unread-fixture'])
    return result.rows[0]?.isRead === true
  } finally {
    await db.end()
  }
}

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
    const thread = page.locator('#conversation-mobile-layout-fixture')
    const reply = thread.getByRole('button', { name: 'Reply', exact: true }).first()
    await expect(reply).toHaveCSS('opacity', '1')
    await reply.click()
    await expect(thread.getByRole('textbox', { name: 'Reply message' })).toBeFocused()
    await expect(page.getByText('Replying to Staff Fixture')).toBeVisible()
    if (width === 320) {
      await thread.getByRole('textbox', { name: 'Reply message' }).fill('Synthetic staff reply')
      await thread.getByRole('button', { name: 'Send reply' }).click()
      await expect.poll(() => hasLinkedReply('mobile-layout-fixture', 'Synthetic staff reply')).toBe(true)
      await expect(page.getByText('Synthetic staff reply', { exact: true }).last()).toBeVisible()
    } else {
      await page.getByRole('button', { name: 'Cancel' }).click()
    }

    await page.goto('/staff/users?tab=all')
    const search = page.getByRole('textbox', { name: 'Search users' })
    const status = page.getByRole('combobox', { name: 'Filter by status' })
    const role = page.getByRole('combobox', { name: 'Filter by role' })
    await expect(search).toBeVisible()
    if (width < 640) {
      const [searchBox, statusBox, roleBox] = await Promise.all([
        search.boundingBox(), status.boundingBox(), role.boundingBox(),
      ])
      expect(searchBox!.width).toBeGreaterThan(240)
      expect(searchBox!.y).toBeGreaterThanOrEqual(Math.max(statusBox!.y + statusBox!.height, roleBox!.y + roleBox!.height))
    }
    await search.fill('Student')
    await expect(search).toHaveValue('Student')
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
      expect(medical.status()).toBe(200)
      expect(await medical.json()).toMatchObject({ success: true, data: null })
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

for (const width of [320, 448, 1280]) {
  test(`student conversation and reply fit ${width}px`, async ({ page, baseURL }) => {
    test.skip(process.env.ACADEMY_TEST_STAGING === '1', 'Uses a local synthetic fixture')
    await page.setViewportSize({ width, height: 854 })
    const csrf = await page.request.get('/api/auth/csrf')
    const login = await page.request.post('/api/auth/callback/credentials', {
      headers: { Origin: baseURL! },
      form: {
        csrfToken: (await csrf.json()).csrfToken,
        email: 'student@test.aerojet.academy',
        password: 'StudentTest123!',
        json: 'true',
      },
    })
    expect(login.status()).toBe(200)
    await page.goto('/student/messages')
    const conversation = page.getByRole('button', { name: /Staff Fixture.*Student layout fixture/ })
    await expect(conversation).toBeVisible()
    await expect(conversation).toHaveAttribute('aria-expanded', 'false')
    await conversation.click()
    await expect(conversation).toHaveAttribute('aria-expanded', 'true')
    const thread = page.locator('#student-conversation-student-mobile-layout-fixture')
    const reply = thread.getByRole('button', { name: 'Reply', exact: true }).first()
    await expect(reply).toHaveCSS('opacity', '1')
    await reply.click()
    await expect(thread.getByRole('textbox', { name: 'Reply message' })).toBeFocused()
    await expect(page.getByText('Replying to Staff Fixture')).toBeVisible()
    if (width === 320) {
      await thread.getByRole('textbox', { name: 'Reply message' }).fill('Synthetic student reply')
      await thread.getByRole('button', { name: 'Send reply' }).click()
      await expect.poll(() => hasLinkedReply('student-mobile-layout-fixture', 'Synthetic student reply')).toBe(true)
      await expect(page.getByText('Synthetic student reply', { exact: true }).last()).toBeVisible()
    } else {
      await page.getByRole('button', { name: 'Cancel' }).click()
    }
    await expect(page.getByText('Replying to Staff Fixture')).toHaveCount(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
  })
}

test('student can mark an owned conversation as read', async ({ page, baseURL }) => {
  test.skip(process.env.ACADEMY_TEST_STAGING === '1', 'Local synthetic fixture only')
  const csrf = await page.request.get('/api/auth/csrf')
  const login = await page.request.post('/api/auth/callback/credentials', {
    headers: { Origin: baseURL! },
    form: {
      csrfToken: (await csrf.json()).csrfToken,
      email: 'student@test.aerojet.academy',
      password: 'StudentTest123!',
      json: 'true',
    },
  })
  expect(login.status()).toBe(200)
  await page.goto('/student/messages')
  const conversation = page.getByRole('button', { name: /Unread conversation fixture/ })
  await expect(conversation.getByText('1 new')).toBeVisible()
  await page.locator('#student-conversation-student-unread-fixture:visible').getByText('A synthetic unread message.', { exact: true }).click()
  await expect(conversation.getByText('1 new')).toHaveCount(0)
  await expect.poll(isSyntheticMessageRead).toBe(true)
  await page.reload()
  await expect(page.getByRole('button', { name: /Unread conversation fixture/ }).getByText('1 new')).toHaveCount(0)
})

for (const width of [320, 448, 768, 1280]) {
  test(`staff audit and shortlisting controls fit ${width}px`, async ({ page, baseURL }) => {
    test.skip(process.env.ACADEMY_TEST_STAGING === '1', 'Local synthetic fixture only')
    expect(process.env.ACADEMY_E2E_LOCAL_FIXTURE).toBe('1')
    expect(baseURL).toBe('http://127.0.0.1:8787')
    await page.setViewportSize({ width, height: 854 })
    const csrf = await page.request.get('/api/auth/csrf')
    const login = await page.request.post('/api/auth/callback/credentials', {
      headers: { Origin: baseURL! },
      form: { csrfToken: (await csrf.json()).csrfToken, email: 'staff@test.aerojet.academy',
        password: 'StaffTest123!', json: 'true' },
    })
    expect(login.status()).toBe(200)
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.name))
    page.on('console', message => { if (message.type() === 'error') errors.push('console') })
    page.on('response', response => {
      const url = new URL(response.url())
      if (url.origin === baseURL && response.status() >= 400) errors.push(response.status() + ' ' + url.pathname)
    })
    const fits = async () => {
      await expect.poll(() => page.evaluate(() =>
        document.documentElement.scrollWidth <= document.documentElement.clientWidth
      )).toBe(true)
    }
    await page.goto('/staff/audit-logs')
    await expect(page.getByRole('heading', { name: 'System Audit Logs' })).toBeVisible()
    await fits()
    await page.goto('/staff/admissions/shortlisting')
    await expect(page.getByRole('heading', { name: /Shortlisting Dashboard/i })).toBeVisible()
    const search = page.getByRole('textbox', { name: 'Search applicants' })
    await expect(search).toBeVisible()
    await search.fill('Synthetic unmatched candidate')
    await expect(page.getByRole('heading', { name: 'No matching applicants' }).first()).toBeVisible()
    const filter = page.getByRole('button', { name: 'Filter', exact: true })
    await filter.click()
    await expect(filter).toHaveAttribute('aria-expanded', 'true')
    await expect(page.getByRole('combobox', { name: 'Programme' })).toHaveValue('')
    await filter.click()
    await expect(filter).toHaveAttribute('aria-expanded', 'false')
    await fits()
    expect(errors).toEqual([])
  })
}

test('shortlisting filters populated synthetic applications by programme', async ({ page, baseURL }) => {
  test.skip(process.env.ACADEMY_TEST_STAGING === '1', 'Local synthetic fixture only')
  expect(process.env.ACADEMY_E2E_LOCAL_FIXTURE).toBe('1')
  expect(baseURL).toBe('http://127.0.0.1:8787')
  const db = new pg.Client({
    connectionString: 'postgresql://academy_e2e:local-only@127.0.0.1:55482/academy_e2e?sslmode=disable',
  })
  await db.connect()
  const ids = ['shortlist-layout-fixture-a', 'shortlist-layout-fixture-b']
  try {
    for (const [id, email, programme] of [
      [ids[0], 'applicant@test.aerojet.academy', 'FULL_TIME_2YEAR'],
      [ids[1], 'unpaid@test.aerojet.academy', 'MODULAR'],
    ]) {
      const inserted = await db.query(
        'INSERT INTO applications (id, "userId", stage, "programmeChoice", "updatedAt") ' +
        'SELECT $1, id, \'APTITUDE_COMPLETED\'::"ApplicationStage", $3::"ProgrammeChoice", now() ' +
        'FROM users WHERE email = $2 RETURNING id', [id, email, programme]
      )
      expect(inserted.rowCount).toBe(1)
    }
    const csrf = await page.request.get('/api/auth/csrf')
    const login = await page.request.post('/api/auth/callback/credentials', {
      headers: { Origin: baseURL! },
      form: { csrfToken: (await csrf.json()).csrfToken, email: 'staff@test.aerojet.academy',
        password: 'StaffTest123!', json: 'true' },
    })
    expect(login.status()).toBe(200)
    await page.setViewportSize({ width: 448, height: 854 })
    await page.goto('/staff/admissions/shortlisting')
    await expect(page.getByText('Applicant Fixture', { exact: true }).first()).toBeVisible()
    await expect(page.getByText('Unpaid Fixture', { exact: true }).first()).toBeVisible()
    await page.getByRole('button', { name: 'Filter', exact: true }).click()
    const programme = page.getByRole('combobox', { name: 'Programme' })
    await programme.selectOption('MODULAR')
    await expect(page.getByText('Unpaid Fixture', { exact: true }).first()).toBeVisible()
    await expect(page.getByText('Applicant Fixture', { exact: true })).toHaveCount(0)
    await page.getByRole('button', { name: 'Clear filter' }).click()
    await expect(page.getByText('Applicant Fixture', { exact: true }).first()).toBeVisible()
    await expect(programme).toHaveValue('')
  } finally {
    try { await db.query('DELETE FROM applications WHERE id = ANY($1)', [ids]) }
    finally { await db.end() }
  }
})

test('non-staff sessions cannot access staff records or decide applications', async ({
  page,
  baseURL,
}) => {
  test.skip(process.env.ACADEMY_TEST_STAGING === '1', 'Local synthetic authorization checks only')
  expect(process.env.ACADEMY_E2E_LOCAL_FIXTURE).toBe('1')
  expect(baseURL).toBe('http://127.0.0.1:8787')
  const paths = [
    '/api/staff/applicants',
    '/api/staff/students',
    '/api/staff/payments',
    '/api/staff/users/counts',
    '/api/staff/finance/overview',
  ]
  for (const role of ['Student', 'Applicant', 'Instructor', 'Examiner']) {
    await page.context().clearCookies()
    const csrf = await page.request.get('/api/auth/csrf')
    const login = await page.request.post('/api/auth/callback/credentials', {
      headers: { Origin: baseURL! },
      form: {
        csrfToken: (await csrf.json()).csrfToken,
        email: role.toLowerCase() + '@test.aerojet.academy',
        password: role + 'Test123!',
        json: 'true',
      },
    })
    expect(login.status()).toBe(200)
    for (const path of paths)
      expect((await page.request.get(path)).status(), role + ' ' + path).toBe(403)
    for (const path of [
      '/api/staff/users/nonexistent-fixture/resend-credentials',
      '/api/staff/users/nonexistent-fixture/toggle-password-change',
      '/api/staff/wallet-topups/nonexistent-fixture/approve',
      '/api/staff/students/nonexistent-fixture/wallet',
      '/api/staff/exams/internal/operations/publish',
      '/api/staff/exams/internal/operations/void',
      '/api/staff/exams/internal/operations/regrade',
      '/api/staff/exams/internal/sessions/nonexistent-fixture/force-submit',
      '/api/staff/exams/internal/banks/nonexistent-fixture/retire',
    ]) {
      expect((await page.request.post(path, { data: {} })).status(), role + ' ' + path).toBe(403)
    }
    for (const action of ['approve', 'reject']) {
      const response = await page.request.post(
        '/api/staff/applicants/nonexistent-fixture/' + action,
        {
          data: { reason: 'Synthetic authorization check' },
        }
      )
      expect(response.status(), role + ' ' + action).toBe(403)
    }
  }
})
