import { readFile, writeFile } from 'node:fs/promises'

// Next inlines NEXT_PUBLIC_* at compile time. Never inherit a developer's localhost URLs.
const { vars } = JSON.parse(await readFile('wrangler.jsonc', 'utf8'))
if (!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) throw new Error('Missing NEXT_PUBLIC_SUPABASE_ANON_KEY')
if (!process.argv.includes('--sanitize-only')) {
  await import('./prepare-cloudflare-pdf.mjs')
  const build = Bun.spawn(['bun', 'run', 'opennextjs-cloudflare', 'build'], {
    env: { ...process.env, ...vars, BUILD_FOR_CLOUDFLARE: '1' },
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
await import('./cloudflare-split-server.mjs')
