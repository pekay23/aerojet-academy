import { defineConfig } from '@playwright/test'

// Remote tests are restricted to the protected fixture Worker.
const staging = process.env.ACADEMY_TEST_STAGING === '1'
if (staging && !process.env.STAGING_TOKEN) throw new Error('Missing STAGING_TOKEN')
const port = Number(process.env.E2E_LOCAL_PORT ?? 8787)
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid E2E_LOCAL_PORT')

export default defineConfig({
  testDir: '.',
  testMatch: ['isolated.pw.ts', 'portal-routes.pw.ts', 'accessibility.pw.ts'],
  workers: 1,
  retries: 0,
  timeout: staging ? 90000 : 30000,
  use: {
    channel: process.env.E2E_BROWSER_CHANNEL || 'chrome',
    serviceWorkers: 'block',
    baseURL: staging ? 'https://aerojet-academy-staging.mazisiparkes.workers.dev' : 'http://127.0.0.1:' + port,
  },
})
