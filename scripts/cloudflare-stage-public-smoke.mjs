import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { stagingSmokeHeaders, STAGING_ORIGIN } from './cloudflare-smoke-access.mjs'

const HERO='/images/hero/hero-slide1.webp'
const DEFAULT_HERO_SHA256='07df22eed13ef81eda7e7468ed5a6b3cc821b5682043a783c266952fd2480da8'
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
export function validateProof(value, head) {
  if (!value) return null
  let p
  try { p=JSON.parse(value) } catch { throw new Error('Malformed candidate proof manifest') }
  assert(p && typeof p==='object','Malformed candidate proof manifest')
  assert(/^[0-9a-f-]{36}$/.test(p.version_id),'Invalid candidate version ID')
  assert(/^[0-9a-f]{40}$/.test(p.source_sha) && p.source_sha===head,'Candidate SHA must match exact PR head')
  assert(/^[0-9a-f]{64}$/.test(p.artifact_sha256),'Invalid artifact digest')
  assert(/^\/_next\/static\/chunks\/[a-zA-Z0-9_-]+\.js$/.test(p.asset_path),'Unsafe candidate asset path')
  assert(/^[0-9a-f]{64}$/.test(p.asset_sha256) && /^[0-9a-f]{64}$/.test(p.hero_sha256),'Invalid asset hash')
  return p
}
export async function publicSmoke({env=process.env, request=fetch}={}) {
  const base=new URL(STAGING_ORIGIN)
  const proof=validateProof(env.ACADEMY_STAGE_EXPECTED_PROOF,env.ACADEMY_STAGE_PR_HEAD)
  const headers=await stagingSmokeHeaders(base,{'User-Agent':'AerojetAcademyReleaseSmoke/1.0'},env,request)
  const get=async path=>{
    // Exact GET-only allowlist; no redirects, cookie reuse, or arbitrary provider destination.
    assert(['/api/health',HERO,'/'].includes(path) || (proof && path===proof.asset_path),'Out-of-scope smoke path')
    const res=await request(new URL(path,base),{headers,redirect:'manual',method:'GET',signal:AbortSignal.timeout(20000)})
    assert.equal(res.status,200,'Public stage GET failed: '+path)
    return res
  }
  const health=await get('/api/health')
  let data;try{data=await health.json()}catch{throw Error('Invalid health JSON')}
  assert(data?.success===true && data?.data?.status==='ok','Stage health did not report ready')
  const hero=await get(HERO)
  assert.equal(sha(Buffer.from(await hero.arrayBuffer())),proof?.hero_sha256??DEFAULT_HERO_SHA256,'Hero bytes did not match reviewed artifact')
  if(proof){
    const asset=await get(proof.asset_path)
    assert.equal(sha(Buffer.from(await asset.arrayBuffer())),proof.asset_sha256,'Candidate JavaScript bytes did not match reviewed artifact')
  }
  // Dynamic homepage performs only required public settings/news reads. Never retain or print returned HTML.
  const home=await (await get('/')).text()
  assert(/<title>[^<]*Aerojet/i.test(home),'Missing Aerojet title')
  assert(home.includes('hero-slide1.webp')&&home.includes('hero-slide2.webp')&&home.includes('hero-slide3.webp'),'Missing homepage hero references')
  assert(!home.includes('actbrdmjmfnhxbscuotz.supabase.co'),'Unexpected production Supabase origin in staged HTML')
  console.log('Authorized public staging health, exact static assets and homepage markup passed; no login or portal/provider requests')
  if(proof)console.log(JSON.stringify({candidateVersion:proof.version_id,source:proof.source_sha,artifact:proof.artifact_sha256,verifiedAsset:proof.asset_path}))
}
if(import.meta.main)await publicSmoke()
