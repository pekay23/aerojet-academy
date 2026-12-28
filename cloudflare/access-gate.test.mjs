import { test, expect, beforeAll } from 'bun:test'
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose'
import { isStagingAuthorized, isStagingCronPath, stripStagingCredentials } from './access-gate.mjs'

const issuer = 'https://fixture.cloudflareaccess.com'
const aud = 'a'.repeat(64)
const allowedEmail = 'owner@example.com'
const env = {
  STAGING_TOKEN: 'synthetic-only',
  STAGING_ACCESS_TEAM_DOMAIN: issuer,
  STAGING_ACCESS_AUD: aud,
  STAGING_ACCESS_EMAIL: allowedEmail,
}
let goodPrivate, badPrivate, keys
beforeAll(async () => {
  const good = await generateKeyPair('RS256')
  goodPrivate = good.privateKey
  badPrivate = (await generateKeyPair('RS256')).privateKey
  keys = () => createLocalJWKSet({ keys: [{ ...awaitlessJwk, kid: 'good-key', alg: 'RS256' }] })
  awaitlessJwk = await exportJWK(good.publicKey)
})
let awaitlessJwk
const request = (token, extra = {}) => new Request('https://staging.example.com', {
  headers: { ...(token ? { 'cf-access-jwt-assertion': token } : {}), ...extra },
})
const sign = (claims = {}, key = goodPrivate) => {
  const now = Math.floor(Date.now() / 1000)
  return new SignJWT({
    iss: issuer, aud: [aud], email: allowedEmail, type: 'app', sub: 'fixture-owner',
    iat: now - 10, nbf: now - 10, exp: now + 60, ...claims
  }).setProtectedHeader({ alg: 'RS256', kid: 'good-key', typ: 'JWT' }).sign(key)
}

test('existing private header remains a separate authenticated alternative', async () => {
  expect(await isStagingAuthorized(request(null, { 'x-academy-staging': 'synthetic-only' }), env, keys)).toBe(true)
  expect(await isStagingAuthorized(request(null, { 'x-academy-staging': 'invalid' }), env, keys)).toBe(false)
})
test('valid signed Access assertion admits only the configured identity', async () => {
  expect(await isStagingAuthorized(request(await sign()), env, keys)).toBe(true)
  expect(await isStagingAuthorized(request(await sign({ email: 'other@example.com' })), env, keys)).toBe(false)
})
test('reject missing, malformed, unsigned and attacker-signed assertions', async () => {
  expect(await isStagingAuthorized(request(null), env, keys)).toBe(false)
  expect(await isStagingAuthorized(request('invalid'), env, keys)).toBe(false)
  expect(await isStagingAuthorized(request(await sign({}, badPrivate)), env, keys)).toBe(false)
  expect(await isStagingAuthorized(request(['e30', 'e30', 'invalid'].join('.')), env, keys)).toBe(false)
})
test('reject wrong issuer, audience, token type, missing claims and expired/future tokens', async () => {
  const now = Math.floor(Date.now()/1000)
  for (const claims of [
    { iss: 'https://attacker.cloudflareaccess.com' }, { aud: ['b'.repeat(64)] },
    { type: 'org' }, { exp: now-300 }, { nbf: now+300 },
    { email: undefined }, { sub: '' }, { exp: undefined }
  ]) expect(await isStagingAuthorized(request(await sign(claims)), env, keys)).toBe(false)
})
test('reject missing or malformed configured Access issuer/audience/owner even for valid token', async () => {
  const token = await sign()
  for (const vars of [
    { STAGING_ACCESS_TEAM_DOMAIN: '' }, { STAGING_ACCESS_TEAM_DOMAIN: 'https://bad.org' },
    { STAGING_ACCESS_AUD: '' }, { STAGING_ACCESS_AUD: 'bad' }, { STAGING_ACCESS_EMAIL: '' }
  ]) expect(await isStagingAuthorized(request(token), {...env,...vars}, keys)).toBe(false)
})
test('strip upstream credentials while preserving ordinary app auth cookies', () => {
  const clean = stripStagingCredentials(request('fake-jwt', {
    'x-academy-staging': 'synthetic-only',
    'cf-access-authenticated-user-email': 'forged',
    cookie: 'next-auth.session-token=demo; CF_Authorization=private; other=keep',
  }))
  expect(clean.headers.get('cf-access-jwt-assertion')).toBeNull()
  expect(clean.headers.get('x-academy-staging')).toBeNull()
  expect(clean.headers.get('cf-access-authenticated-user-email')).toBeNull()
  expect(clean.headers.get('cookie')).toBe('next-auth.session-token=demo; other=keep')
})

test('staging rejects cron routes before application execution', () => {
  for (const path of ['/api/cron', '/api/cron/backup', '/api/cron%2Fbackup', '/API/CRON/backup', '/bad%'])
    expect(isStagingCronPath(path)).toBe(true)
  for (const path of ['/', '/api/auth/providers', '/api/cron-status'])
    expect(isStagingCronPath(path)).toBe(false)
})
