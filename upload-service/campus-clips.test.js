import test from 'node:test'
import assert from 'node:assert/strict'
import worker from './worker.js'
import {publishClip,videoTarget,videoExtension} from './campus-clips.js'
test('campus upload rejects unauthenticated users',async()=>{
 const origin='https://example.org'
 const r=await worker.fetch(new Request(origin+'/campus-clip',{method:'POST',headers:{Origin:origin}}),{ALLOWED_ORIGIN:origin})
 assert.equal(r.status,401)
})
test('reject malformed media and unknown site ids',()=>{
 assert.throws(()=>videoExtension(new Uint8Array(20)))
 assert.equal(videoTarget('P15'),false)
 assert.equal(videoTarget('P14'),true)
})
test('publish compressed clip and station index atomically without force',async()=>{
 const calls=[],id='12345678-1234-1234-1234-123456789abc'
 const gh=async(e,path,method,body)=>{
  calls.push({path,body})
  return {object:{sha:'head'},tree:{sha:'tree'},sha:'new',content:btoa('[]')}
 }
 await publishClip({},'P06',id,new TextEncoder().encode('0000ftypisom0000'),gh,btoa)
 assert.equal(calls.at(-1).body.force,false)
 assert.equal(calls.at(-3).body.tree.length,2)
 assert.equal(JSON.parse(atob(calls.find(c=>c.path==='git/blobs'&&atob(c.body.content).startsWith('[')).body.content))[0].target,'P06')
})
