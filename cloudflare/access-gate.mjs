// Cache keys only for the configured, trusted Access issuer. Never trust token.iss
// to select a network destination. This module is staging-only.
const keySets = new Map()
function keysFor(issuer, createRemoteJWKSet) {
  if (!keySets.has(issuer)) {
    keySets.set(issuer, createRemoteJWKSet(new URL('/cdn-cgi/access/certs', issuer), {
      timeoutDuration: 5000,
      cooldownDuration: 30_000,
    }))
  }
  return keySets.get(issuer)
}

export async function isStagingAuthorized(request, env, getKeys = keysFor) {
  const suppliedHeader = request.headers.get('x-academy-staging')
  if (env.STAGING_TOKEN && suppliedHeader === env.STAGING_TOKEN) return true

  // No fall-through on missing/invalid config, assertion, signature or claims.
  const token = request.headers.get('cf-access-jwt-assertion')
  const issuer = env.STAGING_ACCESS_TEAM_DOMAIN
  const audience = env.STAGING_ACCESS_AUD
  const allowedEmail = env.STAGING_ACCESS_EMAIL?.trim().toLowerCase()
  if (!token || !issuer || !audience || !allowedEmail) return false
  if (!/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer) ||
      !/^[a-f0-9]{64}$/.test(audience)) return false
  try {
    // Defer JOSE module initialization until an actual Access assertion is supplied.
    const { createRemoteJWKSet, jwtVerify } = await import('jose')
    const { payload } = await jwtVerify(token, getKeys(issuer, createRemoteJWKSet), {
      issuer,
      audience,
      algorithms: ['RS256'],
      requiredClaims: ['sub', 'iat', 'exp', 'nbf', 'email'],
      clockTolerance: 5,
    })
    return payload.type === 'app' && typeof payload.sub === 'string' && !!payload.sub &&
      typeof payload.email === 'string' && payload.email.toLowerCase() === allowedEmail
  } catch {
    // No token, user email, or verification error is logged or sent to visitors.
    return false
  }
}

export function stripStagingCredentials(request) {
  const clean = new Request(request)
  for (const header of [
    'x-academy-staging',
    'cf-access-jwt-assertion',
    'cf-access-authenticated-user-email',
    'cf-access-client-id',
    'cf-access-client-secret',
  ]) clean.headers.delete(header)
  const cookie = clean.headers.get('cookie')
  if (cookie) {
    const retained = cookie.split(';').filter(part => !/^\s*CF_Authorization=/i.test(part)).join(';').trim()
    if (retained) clean.headers.set('cookie', retained)
    else clean.headers.delete('cookie')
  }
  return clean
}

// Staging never runs scheduled jobs, including via direct HTTP requests.
export function isStagingCronPath(pathname) {
  try {
    const decoded = decodeURIComponent(pathname).replaceAll('\\', '/')
    return /^\/api\/cron(?:\/|$)/i.test(decoded)
  } catch {
    return true
  }
}
