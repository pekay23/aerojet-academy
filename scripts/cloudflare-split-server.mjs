// OpenNext's worker already imports the generated server handler lazily.
// Wrangler normally inlines that 38 MiB module into the entrypoint, forcing
// parse/compilation at startup. Use its supported external ESM module rules,
// but first prebundle the server with Wrangler so native aliases and WASM
// imports remain valid workerd runtime imports.
import { readFile, writeFile, mkdir, mkdtemp, readdir, copyFile, rm } from 'node:fs/promises'
import { resolve, join } from 'node:path'

const root = process.cwd()
const generated = resolve(root, '.open-next')
const worker = join(generated, 'worker.js')
const destination = join(generated, 'lazy-server')
const original = 'await import("./server-functions/default/handler.mjs")'
const split = 'await import("./lazy-server/handler.mjs")'
const production = JSON.parse(await readFile(resolve(root, 'wrangler.jsonc'), 'utf8'))
const text = await readFile(worker, 'utf8')
if (production.find_additional_modules !== true ||
    !production.rules?.some(rule => rule.type === 'ESModule' && rule.globs?.includes('./lazy-server/handler.mjs')))
  throw new Error('Cloudflare split-server module rule is missing')

if (text.includes(original)) {
  if (text.split(original).length !== 2) throw new Error('Unexpected OpenNext handler imports')
  const temporary = await mkdtemp(join(generated, '.split-build-'))
  const entry = join(generated, 'server-functions/default/handler-entry.mjs')
  let createdEntry = false
  try {
    await writeFile(entry, "export { handler } from './handler.mjs'\n", { flag: 'wx' })
    createdEntry = true
    const config = join(temporary, 'handler-build.json')
    const output = join(temporary, 'output')
    await writeFile(config, JSON.stringify({
      name: 'academy-handler-split-build',
      main: entry,
      compatibility_date: production.compatibility_date,
      compatibility_flags: production.compatibility_flags,
      workers_dev: false,
      preview_urls: false,
      minify: production.minify ?? true,
      upload_source_maps: false,
    }))
    const build = Bun.spawn(['bun', '--no-env-file', 'x', '--no-install', 'wrangler', 'deploy',
      '--config', config, '--dry-run', '--outdir', output], {
      cwd: root, env: { ...process.env, NODE_ENV: 'production' },
      stdout: 'inherit', stderr: 'inherit',
    })
    if (await build.exited !== 0) throw new Error('Independent OpenNext server handler bundle failed')
    const names = await readdir(output)
    const wasm = names.filter(name => name.endsWith('.wasm'))
    if (!names.includes('handler-entry.js') || wasm.length !== 2 ||
        !wasm.some(name => name.endsWith('-query_compiler_fast_bg.wasm')) ||
        !wasm.some(name => name.endsWith('-yoga.wasm')) ||
        names.some(name => !['handler-entry.js', 'README.md', ...wasm].includes(name)))
      throw new Error('Unexpected split server output modules; review module collection rules')
    await rm(destination, { recursive: true, force: true })
    await mkdir(destination, { recursive: true })
    await copyFile(join(output, 'handler-entry.js'), join(destination, 'handler.mjs'))
    for (const name of wasm) await copyFile(join(output, name), join(destination, name))
    await writeFile(worker, text.replace(original, split))
    console.log('OpenNext server handler compiled as lazy ESM with Prisma/Yoga WASM')
  } finally {
    if (createdEntry) await rm(entry, { force: true })
    await rm(temporary, { recursive: true, force: true })
  }
} else if (text.includes(split)) {
  // Sanitize-only runs after an already split build are idempotent.
  const names = await readdir(destination)
  if (!names.includes('handler.mjs') || names.filter(name => name.endsWith('.wasm')).length !== 2)
    throw new Error('Existing split OpenNext module set incomplete')
} else {
  throw new Error('Unknown generated OpenNext worker entrypoint; update split build integration')
}

// Put the existing staging-only wrapper next to the generated Worker so both
// production and staging share the same module base_dir and lazy handler.
const stagingInput = await readFile(resolve(root, 'cloudflare/staging.mjs'), 'utf8')
const stagingImport = "import app from '../.open-next/worker.js'"
if (stagingInput.split(stagingImport).length !== 2) throw new Error('Unexpected staging wrapper import')
const stagingOutput = stagingInput.replace(stagingImport, "import app from './worker.js'")
  .replace("from './access-gate.mjs'", "from '../cloudflare/access-gate.mjs'")
  .replace("from './staging-isolation.mjs'", "from '../cloudflare/staging-isolation.mjs'")
await writeFile(join(generated, 'staging.mjs'), stagingOutput)
