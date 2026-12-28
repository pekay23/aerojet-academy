import { test, expect } from 'bun:test'
import { isIsolatedStagingDatabase, isStagingBlockedIntegrationPath, stagingAppBindings, isolateStagingProcess } from './staging-isolation.mjs'

const valid = {
  STAGING_FIXTURE_VERIFIED: 'true',
  DATABASE_URL: 'postgresql://fixture:synthetic@ep-lively-hall-bmns3op3-pooler.c-18.us-east-1.aws.neon.tech/academy_staging?sslmode=require',
}

test('requires verified fixture provenance and the exact Neon destination', () => {
  expect(isIsolatedStagingDatabase(valid)).toBe(true)
  expect(isIsolatedStagingDatabase({ ...valid, STAGING_FIXTURE_VERIFIED: '' })).toBe(false)
  for (const url of [
    'postgresql://fixture:synthetic@production.example/academy_staging',
    'postgresql://fixture:synthetic@ep-lively-hall-bmns3op3-pooler.c-18.us-east-1.aws.neon.tech/production',
    valid.DATABASE_URL + '&host=production.example',
    valid.DATABASE_URL.replace('sslmode=require', 'sslmode=disable'),
    valid.DATABASE_URL.replace('?sslmode=require', ''),
    valid.DATABASE_URL + '&sslmode=disable',
    valid.DATABASE_URL + '&channel_binding=invalid',
    valid.DATABASE_URL.replace('.tech/', '.tech:6543/'),
    'not a URL',
  ]) expect(isIsolatedStagingDatabase({ ...valid, DATABASE_URL: url })).toBe(false)
})

test('does not forward live outbound credentials or cron bindings', () => {
  const bindings = stagingAppBindings({
    ...valid, RESEND_API_KEY: 'live-synthetic', UPLOADTHING_SECRET: 'live-synthetic',
    CRON_SECRET: 'live-synthetic', DIRECT_URL: 'live-synthetic',
    NEXTAUTH_SECRET: 'synthetic',
  })
  expect(new URL(bindings.DATABASE_URL).pathname).toBe('/academy_staging_synthetic_20261228')
  expect(bindings.RESEND_API_KEY).toBe('disabled-staging')
  expect(bindings.UPLOADTHING_SECRET).toBe('disabled-staging')
  expect(bindings.CRON_SECRET).toBeUndefined()
  expect(bindings.DIRECT_URL).toBeUndefined()
})

test('removes provider process bindings without affecting the test process', () => {
  const previous = process.env
  try {
    process.env = { ...previous, CRON_SECRET: 'synthetic', RESEND_API_KEY: 'synthetic' }
    isolateStagingProcess(stagingAppBindings(valid))
    expect(new URL(process.env.DATABASE_URL).pathname).toBe('/academy_staging_synthetic_20261228')
    expect(process.env.CRON_SECRET).toBeUndefined()
    expect(process.env.RESEND_API_KEY).toBe('disabled-staging')
  } finally { process.env = previous }
})

test('blocks outbound integration routes including encoded paths', () => {
  for (const path of ['/api/webhooks/uploadthing', '/api/uploadthing', '/api/public/contact', '/api%2Fwebhooks/uploadthing', '/bad%'])
    expect(isStagingBlockedIntegrationPath(path)).toBe(true)
  expect(isStagingBlockedIntegrationPath('/api/auth/providers')).toBe(false)
})
