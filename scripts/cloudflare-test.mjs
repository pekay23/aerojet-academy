// Run only against the loopback PostgreSQL service created by CI.
import { mkdir, writeFile, readFile } from 'node:fs/promises'
import { setTimeout as delay } from 'node:timers/promises'
const database = 'postgresql://academy_e2e:local-only@127.0.0.1:55482/academy_e2e?sslmode=disable'
const origin = 'http://127.0.0.1:8787'
const dir = 'tmp/worker-test'
await mkdir(dir, { recursive: true })
const vars = {
  NODE_ENV: 'production', DATABASE_URL: database, NEXTAUTH_URL: origin,
  NEXT_PUBLIC_APP_URL: origin, NEXTAUTH_SECRET: crypto.randomUUID(), CRON_SECRET: crypto.randomUUID(),
  RESEND_API_KEY: 're_test',
  UPLOADTHING_SECRET: 'test', UPLOADTHING_APP_ID: 'test', SUPABASE_BACKUP_ENABLED: 'false',
}
const config = JSON.parse(await readFile('wrangler.jsonc','utf8'))
delete config.services
delete config.routes
await writeFile(dir + '/.dev.vars', '')
await writeFile(dir + '/wrangler.json', JSON.stringify({
  ...config, name: 'academy-local-test', main: '../../.open-next/worker.js',
  base_dir: '../../.open-next', workers_dev: false, preview_urls: false, keep_vars: false,
  assets: { binding: 'ASSETS', directory: '../../.open-next/assets' }, vars,
}))
async function run(...args) {
  const proc = Bun.spawn(['bun', ...args], {
    env: { ...process.env, ...vars, DIRECT_URL: database, LOCAL_CRON_SECRET: vars.CRON_SECRET,
      // The route sweep must never run against a hosted or developer database.
      ACADEMY_E2E_LOCAL_FIXTURE: args[0] === 'run' && args[1] === 'cf:test' ? '1' : '',
    },
    stdout: 'inherit', stderr: 'inherit',
  })
  if (await proc.exited) throw new Error(args.join(' ') + ' failed')
}
if (await fetch(origin).catch(() => null)) throw new Error('Port 8787 already in use')
await run('run', 'prisma', 'db', 'push')
await run('--no-env-file', 'tests/e2e/isolated-seed.ts')
await run('--no-env-file', 'tests/e2e/isolated-rls.mjs')
const server = Bun.spawn(['bunx','--no-install','wrangler','dev','--local','--port','8787','--config',dir + '/wrangler.json'], {
  stdout:'inherit',stderr:'inherit',
})
try {
  for (let i = 0; i < 60; i++) {
    if (server.exitCode !== null) throw new Error('Local Worker exited')
    if ((await fetch(origin + '/api/health').catch(() => null))?.ok) break
    await delay(1000)
  }
  await run('run','cf:smoke')
  await run('run','cf:test')
  await run('--no-env-file','tests/e2e/isolated-recover-exams.ts')
} finally {
  server.kill()
}
