import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, rm, symlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createManifest, verifyManifest } from './cloudflare-stage-artifact.mjs'

test('staging artifact rejects changed bytes, files, source, config and symlinks', async () => {
  const root = await mkdtemp(join(tmpdir(), 'stage-artifact-'))
  try {
    const workerDir = join(root, 'worker'), assetsDir = join(root, 'assets'), configFile = join(root, 'config')
    await mkdir(workerDir); await mkdir(assetsDir)
    await writeFile(join(workerDir, 'worker.js'), 'worker')
    await writeFile(join(assetsDir, 'image.svg'), 'image')
    await writeFile(configFile, 'config')
    const options = { workerDir, assetsDir, configFile, sourceCommit: 'a'.repeat(40) }
    const manifest = await createManifest(options)
    assert.equal(await verifyManifest(manifest, options), true)
    await assert.rejects(verifyManifest(manifest, { ...options, sourceCommit: 'b'.repeat(40) }))
    await writeFile(join(assetsDir, 'image.svg'), 'changed')
    await assert.rejects(verifyManifest(manifest, options))
    await writeFile(join(assetsDir, 'image.svg'), 'image')
    await writeFile(configFile, 'changed')
    await assert.rejects(verifyManifest(manifest, options))
    await writeFile(configFile, 'config')
    await writeFile(join(workerDir, 'extra.js'), 'extra')
    await assert.rejects(verifyManifest(manifest, options))
    await rm(join(workerDir, 'extra.js'))
    await symlink(configFile, join(workerDir, 'link'))
    await assert.rejects(verifyManifest(manifest, options))
  } finally { await rm(root, { recursive: true, force: true }) }
})
