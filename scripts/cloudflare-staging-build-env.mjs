import assert from 'node:assert/strict'

export const STAGE_ORIGIN = 'https://aerojet-academy-staging.mazisiparkes.workers.dev'
const STAGE_HOST = 'aerojet-academy-staging.mazisiparkes.workers.dev'
const SAFE_TOOLCHAIN_ENV = [
  'PATH', 'HOME', 'USER', 'LOGNAME', 'SHELL', 'TMPDIR', 'TMP', 'TEMP',
  'LANG', 'LC_ALL', 'CI', 'NODE_OPTIONS', 'SSL_CERT_FILE', 'SSL_CERT_DIR',
]

export function stagingBuildEnv(config, inherited = process.env) {
  assert.equal(config.name, 'aerojet-academy-staging', 'Refusing a non-staging build target')
  const expected = {
    NODE_ENV: 'production',
    NEXTAUTH_URL: STAGE_ORIGIN,
    NEXT_PUBLIC_APP_URL: STAGE_ORIGIN,
    SUPABASE_BACKUP_ENABLED: 'false',
    GOOGLE_CLIENT_ID: 'disabled',
    UPLOADTHING_APP_ID: 'disabled',
  }
  for (const [key, value] of Object.entries(expected))
    assert.equal(config.vars?.[key], value, 'Unsafe staging build configuration: ' + key)

  // Do not inherit any provider, DB, GitHub, Cloudflare, or NEXT_PUBLIC variables.
  // Missing public Supabase URL/key intentionally makes realtime a graceful no-op.
  const safe = Object.fromEntries(SAFE_TOOLCHAIN_ENV
    .filter(key => typeof inherited[key] === 'string')
    .map(key => [key, inherited[key]]))
  return { ...safe, ...expected, NEXT_PUBLIC_PORTAL_LIVE: 'true',
    NEXT_PUBLIC_SITE_URL: STAGE_ORIGIN, NEXT_PUBLIC_DOMAIN: STAGE_HOST,
    BUILD_FOR_CLOUDFLARE: '1' }
}
