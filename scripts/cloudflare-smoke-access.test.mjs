import { test } from 'bun:test'
import assert from 'node:assert/strict'
import { assertAccessDenied, stagingSmokeHeaders, STAGING_ORIGIN } from './cloudflare-smoke-access.mjs'

const login = 'https://broad-mountain-9279.cloudflareaccess.com/cdn-cgi/access/login/aerojet-academy-staging.mazisiparkes.workers.dev?state=synthetic'
const denial = (status = 302, location = login) => new Response(null, { status, headers: { location } })

test('only exact tenant HTTPS staging Access sign-in denial accepted', () => {
  assert.doesNotThrow(() => assertAccessDenied(denial()))
  for (const response of [
    denial(200), denial(404), denial(301), denial(302, 'https://untrusted.example/'),
    denial(302, 'https://broad-mountain-9279.cloudflareaccess.com/cdn-cgi/access/login/other.example'),
    denial(302, 'http://broad-mountain-9279.cloudflareaccess.com/cdn-cgi/access/login/aerojet-academy-staging.mazisiparkes.workers.dev'),
    denial(302, 'https://broad-mountain-9279.cloudflareaccess.com@untrusted.example/cdn-cgi/access/login/aerojet-academy-staging.mazisiparkes.workers.dev'),
    new Response(null, {status:302}),
  ]) assert.throws(() => assertAccessDenied(response))
})

test('each layer independently denies and both secrets sent only to exact staging origin, no redirects', async () => {
  const calls = []
  const env = {STAGING_TOKEN:'synthetic-app',CF_ACCESS_CLIENT_ID:'synthetic-access-id',CF_ACCESS_CLIENT_SECRET:'synthetic-access-secret'}
  const request = async (url, options) => { calls.push({url,options}); return calls.length === 3 ? new Response(null,{status:404}) : denial() }
  const headers = await stagingSmokeHeaders(new URL(STAGING_ORIGIN), {'User-Agent':'synthetic'}, env, request)
  assert.equal(calls.length,3)
  for (const call of calls) {assert.equal(call.url.href,STAGING_ORIGIN+'/api/health');assert.equal(call.options.redirect,'manual')}
  assert.deepEqual(calls[0].options.headers,{'User-Agent':'synthetic'})
  assert.deepEqual(calls[1].options.headers,{'User-Agent':'synthetic','x-academy-staging':'synthetic-app'})
  assert.deepEqual(calls[2].options.headers,{'User-Agent':'synthetic','CF-Access-Client-Id':'synthetic-access-id','CF-Access-Client-Secret':'synthetic-access-secret'})
  assert.deepEqual(headers,{...calls[2].options.headers,'x-academy-staging':'synthetic-app'})
  await assert.rejects(stagingSmokeHeaders(new URL('https://aerojet-academy-staging.mazisiparkes.workers.dev:444'),{},env,request))
  await assert.rejects(stagingSmokeHeaders(new URL(STAGING_ORIGIN),{}, {},request))
  assert.equal(calls.length,3)
})

test('fail closed if either protection layer unexpectedly allows access', async () => {
  const env = {STAGING_TOKEN:'synthetic',CF_ACCESS_CLIENT_ID:'synthetic',CF_ACCESS_CLIENT_SECRET:'synthetic'}
  for (const failAt of [1,2,3]) {
    let calls=0
    await assert.rejects(stagingSmokeHeaders(new URL(STAGING_ORIGIN),{},env,async () => {
      calls++
      return calls === failAt ? new Response(null,{status:200}) : calls === 3 ? new Response(null,{status:404}) : denial()
    }))
  }
})
