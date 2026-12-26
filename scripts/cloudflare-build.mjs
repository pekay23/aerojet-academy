import { readFile, writeFile, readdir } from 'node:fs/promises'
import { stagingBuildEnv } from './cloudflare-staging-build-env.mjs'

// Next inlines NEXT_PUBLIC_* at compile time. Staging must never consume production public configuration.
const staging = process.argv.includes('--staging')
let buildEnv
if (staging) {
  if (process.argv.includes('--sanitize-only')) throw new Error('Staging requires a fresh build')
  const entries = await readdir('.')
  if (entries.some(name => (name.startsWith('.env') && name !== '.env.example') || name.startsWith('.dev.vars')))
    throw new Error('Staging requires a credential-free checkout')
  const config = JSON.parse(await readFile('cloudflare/staging.jsonc', 'utf8'))
  buildEnv = stagingBuildEnv(config)
} else {
  const { vars } = JSON.parse(await readFile('wrangler.jsonc', 'utf8'))
  if (!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) throw new Error('Missing NEXT_PUBLIC_SUPABASE_ANON_KEY')
  buildEnv = { ...process.env, ...vars, BUILD_FOR_CLOUDFLARE: '1' }
}
if (!process.argv.includes('--sanitize-only')) {
  await import('./prepare-cloudflare-pdf.mjs')
  const build = Bun.spawn(staging ? ['bun', '--no-env-file', 'run', 'opennextjs-cloudflare', 'build']
    : ['bun', 'run', 'opennextjs-cloudflare', 'build'], {
    env: buildEnv,
    stdout: 'inherit', stderr: 'inherit',
  })
  const code = await build.exited
  if (code) process.exit(code)
}
// OpenNext copies all .env files (including .env.local) into this server module.
// Worker secrets and Wrangler bindings are the only source of runtime variables.
await writeFile('.open-next/cloudflare/next-env.mjs',
  'export const production = {}, development = {}, test = {}\n')

// Preserve the server handler as a lazy external ESM, including its two WASM modules.
if (staging) {
  const split = Bun.spawn(['bun', '--no-env-file', 'scripts/cloudflare-split-server.mjs'], {
    env: buildEnv, stdout: 'inherit', stderr: 'inherit',
  })
  if (await split.exited) throw new Error('Staging split build failed')
} else await import('./cloudflare-split-server.mjs')
