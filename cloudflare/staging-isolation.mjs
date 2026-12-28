// The endpoint belongs to Neon project morning-butterfly-65713524,
// branch br-aged-salad-bm866szg. Host checks never log the connection string.
const host = 'ep-lively-hall-bmns3op3.c-18.us-east-1.aws.neon.tech'
const poolHost = host.replace('.c-18.', '-pooler.c-18.')
const allowedQuery = new Set(['sslmode', 'channel_binding'])
const secureTlsModes = new Set(['require', 'verify-ca', 'verify-full'])

export function isIsolatedStagingDatabase(env) {
  if (env.STAGING_FIXTURE_VERIFIED !== 'true' || typeof env.DATABASE_URL !== 'string') return false
  try {
    const url = new URL(env.DATABASE_URL)
    const keys = [...url.searchParams.keys()]
    return ['postgres:', 'postgresql:'].includes(url.protocol) &&
      [host, poolHost].includes(url.hostname) &&
      (!url.port || url.port === '5432') &&
      url.pathname === '/academy_staging' && !url.hash &&
      keys.every(key => allowedQuery.has(key)) && new Set(keys).size === keys.length &&
      secureTlsModes.has(url.searchParams.get('sslmode')) &&
      (!url.searchParams.has('channel_binding') ||
        ['require', 'prefer', 'disable'].includes(url.searchParams.get('channel_binding')))
  } catch { return false }
}

// Only bindings needed by the application are forwarded. Required provider
// validation receives inert values, so live provider keys never reach the app.
export function isStagingBlockedIntegrationPath(pathname) {
  try {
    const path = decodeURIComponent(pathname).replaceAll('\\', '/')
    return /^\/api\/(?:webhooks|uploadthing)(?:\/|$)/i.test(path) ||
      /^\/api\/public\/contact(?:\/|$)/i.test(path)
  } catch { return true }
}

export function stagingAppBindings(env) {
  // Preserve the opaque credentials in memory and select the newly seeded database.
  // The original database and its records remain untouched.
  const database = new URL(env.DATABASE_URL)
  database.pathname = '/academy_staging_synthetic_20261228'
  return {
    ASSETS: env.ASSETS,
    IMAGES: env.IMAGES,
    DATABASE_URL: database.toString(),
    NEXTAUTH_SECRET: env.NEXTAUTH_SECRET,
    NEXTAUTH_URL: env.NEXTAUTH_URL,
    NEXT_PUBLIC_APP_URL: env.NEXT_PUBLIC_APP_URL,
    NODE_ENV: 'production',
    AEROJET_STAGING_MODE: 'true',
    SUPABASE_BACKUP_ENABLED: 'false',
    RESEND_API_KEY: 'disabled-staging',
    UPLOADTHING_SECRET: 'disabled-staging',
    UPLOADTHING_APP_ID: 'disabled',
  }
}

export function isolateStagingProcess(bindings) {
  if (typeof process === 'undefined' || !process.env) return
  for (const name of [
    'CRON_SECRET', 'DIRECT_URL', 'LOCAL_DATABASE_URL', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET',
    'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_DATABASE_URL', 'STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET',
    'RESEND_WEBHOOK_SECRET', 'UPSTASH_REDIS_REST_TOKEN', 'RECAPTCHA_SECRET_KEY',
  ]) delete process.env[name]
  process.env.DATABASE_URL = bindings.DATABASE_URL
  process.env.AEROJET_STAGING_MODE = 'true'
  for (const name of ['RESEND_API_KEY', 'UPLOADTHING_SECRET', 'UPLOADTHING_APP_ID', 'SUPABASE_BACKUP_ENABLED'])
    process.env[name] = bindings[name]
}
