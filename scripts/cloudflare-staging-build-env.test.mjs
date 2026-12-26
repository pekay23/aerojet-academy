import { test } from 'bun:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { stagingBuildEnv, STAGE_ORIGIN } from './cloudflare-staging-build-env.mjs'

const stage = JSON.parse(await readFile(new URL('../cloudflare/staging.jsonc', import.meta.url), 'utf8'))
test('stage build ignores inherited production public URLs and provider secrets', () => {
  const inherited = { PATH:'/synthetic', CI:'true', NODE_OPTIONS:'--max-old-space-size=6144',
    NEXT_PUBLIC_SUPABASE_URL:'https://production-test.invalid', NEXT_PUBLIC_SUPABASE_ANON_KEY:'synthetic-not-a-secret',
    NEXT_PUBLIC_APP_URL:'https://production-test.invalid', NEXT_PUBLIC_SITE_URL:'https://production-test.invalid',
    NEXT_PUBLIC_DOMAIN:'production-test.invalid', NEXTAUTH_URL:'https://production-test.invalid',
    DATABASE_URL:'synthetic', RESEND_API_KEY:'synthetic', STRIPE_SECRET_KEY:'synthetic',
    SUPABASE_SERVICE_ROLE_KEY:'synthetic', UPLOADTHING_SECRET:'synthetic', CLOUDFLARE_API_TOKEN:'synthetic' }
  const result = stagingBuildEnv(stage, inherited)
  assert.equal(result.NEXT_PUBLIC_APP_URL, STAGE_ORIGIN)
  assert.equal(result.NEXT_PUBLIC_SITE_URL, STAGE_ORIGIN)
  assert.equal(result.NEXTAUTH_URL, STAGE_ORIGIN)
  assert.equal(result.NEXT_PUBLIC_DOMAIN, new URL(STAGE_ORIGIN).hostname)
  assert.equal(result.SUPABASE_BACKUP_ENABLED,'false')
  for(const key of ['NEXT_PUBLIC_SUPABASE_URL','NEXT_PUBLIC_SUPABASE_ANON_KEY','DATABASE_URL','RESEND_API_KEY','STRIPE_SECRET_KEY','SUPABASE_SERVICE_ROLE_KEY','UPLOADTHING_SECRET','CLOUDFLARE_API_TOKEN'])
    assert.equal(Object.hasOwn(result,key),false,key)
  assert.equal(result.PATH,'/synthetic')
  assert.equal(result.CI,'true')
})
test('stage target and exact staged integration settings fail closed', () => {
  assert.throws(() => stagingBuildEnv({...stage,name:'aerojet-academy'},{}))
  for(const key of ['NEXT_PUBLIC_APP_URL','NEXTAUTH_URL','SUPABASE_BACKUP_ENABLED','GOOGLE_CLIENT_ID','UPLOADTHING_APP_ID'])
    assert.throws(() => stagingBuildEnv({...stage,vars:{...stage.vars,[key]:'unsafe'}},{}))
})
