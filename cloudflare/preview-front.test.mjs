import { expect, test } from 'bun:test'
import { preview } from './preview-front.mjs'
const front = 'https://academy-preview.example.com'
const staging = 'https://aerojet-academy-staging.mazisiparkes.workers.dev'
const fakeToken = 'synthetic-private-staging'
function mock() {
  let calls = []
  return { calls, env: { STAGING_TOKEN: fakeToken, STAGING: {
    fetch: async request => {
      calls.push(request)
      return new Response('Homepage', { headers: {
        'Set-Cookie': 'accidental-session=fixture',
        'x-academy-staging': fakeToken,
        'Cache-Control': 'public,max-age=3600',
      } })
    },
  } } }
}
const validAccess = async (request, env) => {
  expect(env.STAGING_TOKEN).toBeUndefined()
  return request.headers.get('cf-access-jwt-assertion') === 'synthetic-access'
}
test('read-only preview forwards exact stage origin and server-only token through service binding', async () => {
  const { calls, env } = mock()
  const request = new Request(front + '/images/hero/hero-slide1.webp?x=1', { headers: {
    'cf-access-jwt-assertion': 'synthetic-access',
    cookie: 'CF_Authorization=synthetic; next-auth.session-token=fixture',
    authorization: 'Bearer not-forwarded',
  } })
  const r = await preview(request, env, validAccess)
  expect(r.status).toBe(200)
  expect(await r.text()).toBe('Homepage')
  expect(calls.length).toBe(1)
  expect(calls[0].url).toBe(staging + '/images/hero/hero-slide1.webp?x=1')
  expect(calls[0].headers.get('x-academy-staging')).toBe(fakeToken)
  for(const h of ['cookie','authorization','cf-access-jwt-assertion']) expect(calls[0].headers.get(h)).toBeNull()
  expect(r.headers.get('set-cookie')).toBeNull()
  expect(r.headers.get('x-academy-staging')).toBeNull()
  expect(r.headers.get('cache-control')).toBe('private, no-store')
})
test('deny non-Access, forged assertion, client token, writings and private routes without upstream access', async () => {
  const { calls, env } = mock()
  for (const [path,headers,method] of [
    ['/',{},'GET'], ['/',{'cf-access-jwt-assertion':'forged'},'GET'],
    ['/',{'cf-access-jwt-assertion':'synthetic-access','x-academy-staging':fakeToken},'GET'],
    ['/','synthetic-access','POST'], ['/staff/dashboard','synthetic-access','GET'],
    ['/api/public/register','synthetic-access','GET'], ['/register','synthetic-access','GET'],
  ]) {
    const req=new Request(front+path,{method,headers:typeof headers==='string'?{'cf-access-jwt-assertion':headers}:headers})
    expect((await preview(req,env,validAccess)).status).toBe(404)
  }
  expect(calls.length).toBe(0)
})
test('rewrite only same staging origin redirects and block external origin redirects', async () => {
  const { env }=mock()
  const request=new Request(front+'/',{headers:{'cf-access-jwt-assertion':'synthetic-access'}})
  env.STAGING.fetch=async()=>new Response(null,{status:302,headers:{location:staging+'/login'}})
  expect((await preview(request,env,validAccess)).headers.get('location')).toBe(front+'/login')
  env.STAGING.fetch=async()=>new Response(null,{status:302,headers:{location:'https://outside.example/'}})
  expect((await preview(request,env,validAccess)).status).toBe(404)
})
