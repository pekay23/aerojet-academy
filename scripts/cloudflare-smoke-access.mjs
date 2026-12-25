import assert from 'node:assert/strict'

export const STAGING_ORIGIN = 'https://aerojet-academy-staging.mazisiparkes.workers.dev'
const ACCESS_ORIGIN = 'https://broad-mountain-9279.cloudflareaccess.com'
const ACCESS_LOGIN_PATH = '/cdn-cgi/access/login/aerojet-academy-staging.mazisiparkes.workers.dev'

export function assertAccessDenied(response) {
  assert.equal(response.status, 302, 'Anonymous staging request must be denied by Cloudflare Access')
  const location = response.headers.get('location')
  assert(location, 'Access denial must redirect to the exact staging sign-in')
  // Never follow the redirect. Do not print Location (its query may contain state).
  let target
  try { target = new URL(location) } catch { throw new Error('Invalid Access denial redirect') }
  assert(target.origin === ACCESS_ORIGIN && target.pathname === ACCESS_LOGIN_PATH &&
    !target.username && !target.password, 'Unexpected Access denial destination')
}

export async function stagingSmokeHeaders(base, headers, env = process.env, request = fetch) {
  assert(base.origin === STAGING_ORIGIN && !base.username && !base.password,
    'Staging credentials may only be sent to the exact approved HTTPS origin')
  for (const name of ['STAGING_TOKEN', 'CF_ACCESS_CLIENT_ID', 'CF_ACCESS_CLIENT_SECRET'])
    assert(env[name], 'Missing staging credential: ' + name)
  const url = new URL('/api/health', base)
  const access = { ...headers, 'CF-Access-Client-Id': env.CF_ACCESS_CLIENT_ID,
    'CF-Access-Client-Secret': env.CF_ACCESS_CLIENT_SECRET }
  const app = { ...headers, 'x-academy-staging': env.STAGING_TOKEN }
  const options = supplied => ({ headers: supplied, redirect: 'manual', signal: AbortSignal.timeout(20000) })
  const anonymous = await request(url, options(headers))
  assertAccessDenied(anonymous)
  await anonymous.body?.cancel()
  const appOnly = await request(url, options(app))
  assertAccessDenied(appOnly)
  await appOnly.body?.cancel()
  const accessOnly = await request(url, options(access))
  assert.equal(accessOnly.status, 404, 'The application staging token must still be required for the CI service identity')
  await accessOnly.body?.cancel()
  console.log('Staging privacy: anonymous and app-only Access denial; service identity alone denied')
  return { ...access, 'x-academy-staging': env.STAGING_TOKEN }
}
