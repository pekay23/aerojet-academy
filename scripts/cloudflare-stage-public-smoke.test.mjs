import { test } from 'bun:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { publicSmoke, validateProof } from './cloudflare-stage-public-smoke.mjs'
const login='https://broad-mountain-9279.cloudflareaccess.com/cdn-cgi/access/login/aerojet-academy-staging.mazisiparkes.workers.dev'
const hash=s=>createHash('sha256').update(s).digest('hex')
const head='a'.repeat(40),proof={version_id:'11111111-1111-1111-1111-111111111111',source_sha:head,artifact_sha256:'b'.repeat(64),asset_path:'/_next/static/chunks/synthetic.js',asset_sha256:hash('synthetic-js'),hero_sha256:hash('synthetic-image')}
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
  return new Response('<title>Aerojet</title> hero-slide1.webp hero-slide2.webp hero-slide3.webp')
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
