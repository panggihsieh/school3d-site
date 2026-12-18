import test from 'node:test';
import assert from 'node:assert/strict';
import {expertPreview} from './expert-preview.js';
const url='https://worker/expert-preview/MOE212344/11111111-1111-1111-1111-111111111111/22222222-2222-2222-2222-222222222222';
test('preview escapes labels, exposes only thumbnail metadata and preserves guest fragment on navigation',async()=>{
 const env={EXPERT_CASES:{idFromName:x=>x,get:()=>({fetch:async()=>Response.json({label:'T001<"&'})})}};
 const r=await expertPreview(new Request(url),env),html=await r.text();
 assert.equal(r.headers.get('Cache-Control'),'no-store');
 assert.ok(html.includes('T001&lt;&quot;&amp;｜校樹辨識求救'));
 assert.ok(html.includes('location.replace(target+location.hash)'));
 assert.ok(!html.includes('Authorization'));
 assert.equal((await expertPreview(new Request(url+'/other'),env)).status,404);
});
