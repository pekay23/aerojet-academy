import { isStagingAuthorized, stripStagingCredentials } from './access-gate.mjs'
const UPSTREAM = 'https://aerojet-academy-staging.mazisiparkes.workers.dev'
const denied = () => new Response('Not Found', { status: 404, headers: { 'Cache-Control': 'private, no-store' } })

// Fallback *read-only public-site preview*: Cloudflare Access is required at
// its own hostname and this Worker independently checks the signed assertion.
// Never expose staging credentials or allow portal/session/write operations.
export async function preview(request, env, authorize = isStagingAuthorized) {
  if (!env.STAGING_TOKEN || !env.STAGING || !request.headers.get('cf-access-jwt-assertion') ||
      request.headers.get('x-academy-staging')) return denied()
  if (!(await authorize(request, { ...env, STAGING_TOKEN: undefined }))) return denied()
  if (!['GET', 'HEAD'].includes(request.method)) return denied()
  const inbound = new URL(request.url)
  // Fixed-origin URL construction, no user-selected origin.
  const target = new URL(UPSTREAM)
  target.pathname = inbound.pathname
  target.search = inbound.search
  // Portal auth and API writes are not supported by this fallback.
  let pathname
  try { pathname = decodeURIComponent(inbound.pathname) } catch { return denied() }
  if (/^\/(?:api|staff|student|applicant|instructor|examiner|admin|exam|register)(?:\/|$)/i.test(pathname) ||
      /%|\\|\/\.\.?\//.test(pathname)) return denied()
  const headers = stripStagingCredentials(request).headers
  for (const name of ['cookie', 'authorization', 'host', 'origin', 'referer']) headers.delete(name)
  headers.set('x-academy-staging', env.STAGING_TOKEN)
  const upstream = await env.STAGING.fetch(new Request(target, {
    method: request.method, headers, redirect: 'manual',
  }))
  const result = new Headers(upstream.headers)
  result.delete('set-cookie')
  result.delete('x-academy-staging')
  result.set('Cache-Control', 'private, no-store')
  const location = result.get('location')
  if (location) {
    const resolved = new URL(location, target)
    if (resolved.origin !== UPSTREAM) return denied()
    result.set('location', inbound.origin + resolved.pathname + resolved.search + resolved.hash)
  }
  return new Response(upstream.body, { status: upstream.status, headers: result })
}
export default { fetch(request, env) { return preview(request, env) } }
