import assert from 'node:assert/strict'

const base = new URL(process.argv[2] || 'http://127.0.0.1:8787')
const headers = { 'User-Agent': 'AerojetAcademyReleaseSmoke/1.0' }
if (base.hostname === 'aerojet-academy-staging.mazisiparkes.workers.dev') {
  assert.equal(base.protocol, 'https:')
  assert(process.env.STAGING_TOKEN, 'Missing staging token')
  headers['x-academy-staging'] = process.env.STAGING_TOKEN
  const denied = await fetch(new URL('/api/health', base), { redirect: 'manual' })
  assert.equal(denied.status, 404, 'Staging must be private')
}
async function get(path, status = 200) {
  const res = await fetch(new URL(path, base), { headers, redirect: 'manual', signal: AbortSignal.timeout(20000) })
  if (res.status !== status) {
    console.error('Smoke response', { path, status: res.status, server: res.headers.get('server'), ray: res.headers.get('cf-ray'), contentType: res.headers.get('content-type') })
  }
  assert.equal(res.status, status, path + ' returned ' + res.status)
  console.log(status, path)
  return res.text()
}
const home = await get('/')
assert.match(home, /<title>.*Aerojet/i)
const chunk = home.match(/src="(\/_next\/static\/[^"]+\.js)"/)?.[1]
assert(chunk, 'Expected application JS')
assert((await get(chunk)).length > 100)
assert.match(await get('/login'), /<title>Sign In/i)
assert.equal(JSON.parse(await get('/api/health')).data.status, 'ok')
assert.deepEqual(JSON.parse(await get('/api/auth/session')), {})
assert(JSON.parse(await get('/api/auth/csrf')).csrfToken)
await get('/api/images/proxy', 401)
for (const role of ['staff', 'student', 'applicant', 'instructor', 'examiner']) {
  const page = await get('/' + role)
  assert.match(page, /http-equiv="refresh" content="\d+;url=\/login"/, role)
}
