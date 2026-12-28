import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { lstat, readdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve, relative, isAbsolute } from 'node:path'
import { pathToFileURL } from 'node:url'

const digest = bytes => createHash('sha256').update(bytes).digest('hex')

async function inventory(root, prefix) {
  const files = []
  async function visit(path, name) {
    const stat = await lstat(path)
    if (stat.isSymbolicLink()) throw new Error('Symlinks are not allowed in release inputs')
    if (stat.isDirectory()) {
      for (const child of (await readdir(path)).sort()) await visit(join(path, child), name + '/' + child)
    } else if (stat.isFile()) {
      files.push({ path: name, sha256: digest(await readFile(path)) })
    } else throw new Error('Unsupported release input')
  }
  await visit(root, prefix)
  return files
}

export async function createManifest({ workerDir, assetsDir, configFile, sourceCommit }) {
  if (!/^[0-9a-f]{40}$/.test(sourceCommit)) throw new Error('Invalid source commit')
  const config = await lstat(configFile)
  if (!config.isFile() || config.isSymbolicLink()) throw new Error('Invalid staging config')
  const files = [
    ...await inventory(workerDir, 'worker'),
    ...await inventory(assetsDir, 'assets'),
    { path: 'config/staging.jsonc', sha256: digest(await readFile(configFile)) },
  ]
  if (!files.some(f => f.path.startsWith('worker/')) || !files.some(f => f.path.startsWith('assets/')))
    throw new Error('Empty release input')
  return { sourceCommit, kind: 'wrangler-staging-dry-run-and-assets', files }
}

export async function verifyManifest(expected, options) {
  const actual = await createManifest(options)
  if (expected.sourceCommit !== actual.sourceCommit || expected.kind !== actual.kind)
    throw new Error('Release source or kind mismatch')
  if (!Array.isArray(expected.files) || expected.files.length !== actual.files.length)
    throw new Error('Release file count mismatch')
  const expectedFiles = new Map(expected.files.map(f => [f.path, f.sha256]))
  if (expectedFiles.size !== actual.files.length ||
      actual.files.some(f => expectedFiles.get(f.path) !== f.sha256))
    throw new Error('Release file digest mismatch')
  return true
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [mode, manifestPath, workerDir, assetsDir] = process.argv.slice(2)
  if (!['create', 'verify'].includes(mode) || !manifestPath || !workerDir || !assetsDir)
    throw new Error('Usage: cloudflare-stage-artifact.mjs create|verify MANIFEST WRANGLER_DRY_RUN_DIR ASSETS_DIR')
  for (const dir of [workerDir, assetsDir]) {
    const rel = relative(resolve(dir), resolve(manifestPath))
    if (!rel.startsWith('..' + '/') && rel !== '..' && !isAbsolute(rel))
      throw new Error('Manifest must be outside release inputs')
  }
  const sourceCommit = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
  if (execFileSync('git', ['status', '--porcelain', '--untracked-files=no'], { encoding: 'utf8' }).trim())
    throw new Error('Tracked checkout must be clean')
  const options = { workerDir, assetsDir, configFile: 'cloudflare/staging.jsonc', sourceCommit }
  if (mode === 'create') {
    await writeFile(manifestPath, JSON.stringify(await createManifest(options)) + '\n', { flag: 'wx' })
  } else {
    await verifyManifest(JSON.parse(await readFile(manifestPath, 'utf8')), options)
  }
  console.log('Staging artifact ' + mode + ' succeeded for ' + sourceCommit)
}
