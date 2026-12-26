import { test } from 'bun:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { publicSmoke, validateProof, homepageDiagnostics } from './cloudflare-stage-public-smoke.mjs'
const login='https://broad-mountain-9279.cloudflareaccess.com/cdn-cgi/access/login/aerojet-academy-staging.mazisiparkes.workers.dev'
const hash=s=>createHash('sha256').update(s).digest('hex')
const head='a'.repeat(40),proof={version_id:'11111111-1111-1111-1111-111111111111',source_sha:head,artifact_sha256:'b'.repeat(64),asset_path:'/_next/static/chunks/synthetic.js',asset_sha256:hash('synthetic-js'),hero_sha256:hash('synthetic-image')}
const homepage='<title>Aerojet</title><section aria-label="Hero image slideshow"><h1><span>Your Journey to Becoming</span><span>a Certified Aircraft Technician Starts Here.</span></h1><img src="/images/hero/hero-slide1.webp"><img src="/_next/image?url=%2Fimages%2Fhero%2Fhero-slide2.webp"><img src="/images/hero/hero-slide3.webp"></section>'
const env={STAGING_TOKEN:'fake',CF_ACCESS_CLIENT_ID:'fake',CF_ACCESS_CLIENT_SECRET:'fake',ACADEMY_STAGE_EXPECTED_PROOF:JSON.stringify(proof),ACADEMY_STAGE_PR_HEAD:head}
test('candidate proof rejects wrong head and untrusted asset path',()=>{
 assert.deepEqual(validateProof(JSON.stringify(proof),head),proof)
 assert.throws(()=>validateProof(JSON.stringify(proof),'c'.repeat(40)))
 assert.throws(()=>validateProof(JSON.stringify({...proof,asset_path:'https://example.com/secret.js'}),head))
})
test('public smoke uses only three privacy probes then health, reviewed static assets and homepage, never follows redirects',async()=>{
 const calls=[]
 await publicSmoke({env,request:async(url,opts)=>{
  calls.push({url,opts})
  if(calls.length<3)return new Response(null,{status:302,headers:{location:login}})
  if(calls.length===3)return new Response(null,{status:404})
  if(url.pathname==='/api/health')return Response.json({success:true,data:{status:'ok'}})
  if(url.pathname==='/images/hero/hero-slide1.webp')return new Response('synthetic-image')
  if(url.pathname===proof.asset_path)return new Response('synthetic-js')
  return new Response(homepage,{headers:{'content-type':'text/html; charset=utf-8'}})
 }})
 assert.deepEqual(calls.map(x=>x.url.pathname),['/api/health','/api/health','/api/health','/api/health','/images/hero/hero-slide1.webp',proof.asset_path,'/'])
 for(const {url,opts} of calls){assert.equal(url.hostname,'aerojet-academy-staging.mazisiparkes.workers.dev');assert.equal(opts.redirect,'manual');assert.ok(!opts.method||opts.method==='GET')}
})
test('fails on wrong asset hash before homepage',async()=>{
 let calls=0
 await assert.rejects(publicSmoke({env,request:async(url)=>{
  calls++
  if(calls<3)return new Response(null,{status:302,headers:{location:login}})
  if(calls===3)return new Response(null,{status:404})
  if(url.pathname==='/api/health')return Response.json({success:true,data:{status:'ok'}})
  return new Response('wrong-image')
 }}))
 assert.equal(calls,5)
})

test('homepage diagnostic detects actual images and encoded src, never includes body values',()=>{
 const d=homepageDiagnostics(homepage+'<p>synthetic-private-marker</p>',200,'text/html')
 assert.equal(d.heroHeading,true); assert.equal(d.carousel,true)
 assert.deepEqual(d.heroReferences,[true,true,true]); assert.deepEqual(d.plainImageReferences,[true,false,true]); assert.deepEqual(d.encodedImageReferences,[false,true,false]); assert.equal(d.errorPlaceholder,false)
 assert.equal(JSON.stringify(d).includes('synthetic-private-marker'),false)
 const placeholder=homepageDiagnostics('<title>Aerojet</title><p>Application error: synthetic-private-marker</p>',200,'text/html')
 assert.deepEqual(placeholder.heroReferences,[false,false,false]); assert.equal(placeholder.errorPlaceholder,true); assert.equal(placeholder.heroHeading,false)
})
test('candidate and baseline both fail when the homepage lacks any hero reference',async()=>{
 for(const candidate of [true,false]){
  let calls=0
  const modeEnv=candidate?env:{...env,ACADEMY_STAGE_EXPECTED_PROOF:''}
  const heroBytes=candidate?'synthetic-image':readFileSync(new URL('../public/images/hero/hero-slide1.webp',import.meta.url))
  await assert.rejects(publicSmoke({env:modeEnv,request:async(url)=>{
   calls++
   if(calls<3)return new Response(null,{status:302,headers:{location:login}})
   if(calls===3)return new Response(null,{status:404})
   if(url.pathname==='/api/health')return Response.json({success:true,data:{status:'ok'}})
   if(url.pathname==='/images/hero/hero-slide1.webp')return new Response(heroBytes)
   if(url.pathname===proof.asset_path)return new Response('synthetic-js')
   return new Response('<title>Aerojet</title><img src="/images/hero/hero-slide1.webp">',{headers:{'content-type':'text/html'}})
  }}),/Missing homepage hero references/)
  assert.equal(calls,candidate?7:6)
 }
})
