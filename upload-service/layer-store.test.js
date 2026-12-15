import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './worker.js';
import {CampusLayerStore} from './layer-store.js';
import {DEFAULT_SHARED_SETTINGS} from '../dist/tree/layer-published-default.js';
const state=()=>{let value;const storage={get:async()=>structuredClone(value),put:async(k,v)=>{value=structuredClone(v);},transaction:async fn=>fn(storage)};return new CampusLayerStore({storage});};
const req=(revision,settings=DEFAULT_SHARED_SETTINGS,uid='admin-uid')=>new Request('https://internal/published',{method:'POST',headers:uid?{'X-Verified-Uid':uid}:{},body:JSON.stringify({expectedRevision:revision,settings})});
test('all readers see the same seeded 23-node published mask',async()=>{
 const store=state(),data=await(await store.fetch(new Request('https://internal/published'))).json();assert.equal(data.revision,0);assert.equal(data.settings.boundarySegments.length,23);assert.equal(data.settings.locked,true);assert.equal(data.settings.stationState.points.length,15);
});
test('a legacy publication advertises the current ID mode without rewriting stored data',async()=>{
 const settings=structuredClone(DEFAULT_SHARED_SETTINGS);
 delete settings.stationState.labelMode;
 const store=new CampusLayerStore({storage:{get:async()=>({settings,revision:1,updatedAt:null})}});
 const published=await(await store.fetch(new Request('https://internal/published'))).json();
 assert.equal(published.revision,1);
 assert.equal(published.settings.stationState.labelMode,'id');
 assert.equal(settings.stationState.labelMode,undefined);
});
test('publish updates the shared revision and stale devices cannot overwrite it',async()=>{
 const store=state();const first=await store.fetch(req(0));assert.equal(first.status,200);assert.equal((await first.json()).revision,1);
 assert.equal((await store.fetch(req(0))).status,409);
 const data=await(await store.fetch(new Request('https://internal/published'))).json();assert.equal(data.revision,1);assert.equal(data.updatedBy,undefined);
 const next=structuredClone(DEFAULT_SHARED_SETTINGS);next.locked=false;next.size=4;assert.equal((await store.fetch(req(1,next))).status,200);
 const current=await(await store.fetch(new Request('https://internal/published'))).json();assert.equal(current.revision,2);assert.equal(current.settings.size,4);assert.equal(current.settings.locked,false);
});
test('invalid settings and missing verified identities never update the published state',async()=>{
 const store=state();assert.equal((await store.fetch(req(0,DEFAULT_SHARED_SETTINGS,''))).status,401);
 const invalid=structuredClone(DEFAULT_SHARED_SETTINGS);invalid.boundarySegments[0][0]=[Infinity,0];assert.equal((await store.fetch(req(0,invalid))).status,400);
 const incomplete=structuredClone(DEFAULT_SHARED_SETTINGS);delete incomplete.stationState;
 assert.equal((await store.fetch(req(0,incomplete))).status,400);
 assert.equal((await(await store.fetch(new Request('https://internal/published'))).json()).revision,0);
});
test('station label mode persists across devices and old clients cannot erase it',async()=>{
 const store=state(),settings=structuredClone(DEFAULT_SHARED_SETTINGS);
 const read=async()=>await(await store.fetch(new Request('https://internal/published'))).json();
 assert.equal((await read()).settings.stationState.labelMode,'name');
 let revision=0;
 for(const mode of ['id','name','both']){
  settings.stationState.labelMode=mode;
  assert.equal((await store.fetch(req(revision++,settings))).status,200);
  assert.equal((await read()).settings.stationState.labelMode,mode);
 }
 delete settings.stationState.labelMode;
 settings.stationState.style.fontSize=34;
 assert.equal((await store.fetch(req(revision++,settings))).status,200);
 const persisted=(await read()).settings.stationState;
 assert.equal(persisted.labelMode,'both');
 assert.equal(persisted.style.fontSize,34);
 assert.deepEqual(persisted.points,DEFAULT_SHARED_SETTINGS.stationState.points);
 settings.stationState.labelMode='other';
 assert.equal((await store.fetch(req(revision,settings))).status,400);
 assert.equal((await read()).revision,revision);
});
test('public read works but public write is rejected by Firebase auth before storage',async()=>{
 let calls=0;const env={ALLOWED_ORIGIN:'https://panggihsieh.github.io',CAMPUS_LAYERS:{idFromName:n=>n,get:()=>({fetch:async()=>{calls++;return Response.json({revision:0});}})}};
 const read=await worker.fetch(new Request('https://worker/campus/layers',{headers:{Origin:env.ALLOWED_ORIGIN}}),env);assert.equal(read.status,200);assert.equal(calls,1);
 const write=await worker.fetch(new Request('https://worker/campus/layers',{method:'POST',headers:{Origin:env.ALLOWED_ORIGIN,'X-Verified-Uid':'forged'},body:'{}'}),env);assert.equal(write.status,401);assert.equal(calls,1);
});

test('shared object locks and positions survive old editor writes; stale and malformed writes cannot overwrite them',async()=>{
 const store=state(),settings=structuredClone(DEFAULT_SHARED_SETTINGS);
 settings.objectState={defaultLocked:false,items:{'building:R05':{dx:40,dy:-15,locked:true},'region:R05':{dx:5,dy:0,locked:false},'ecology:EC02':{dx:-100,dy:200}}};
 const read=async()=>await(await store.fetch(new Request('https://internal/published'))).json();
 assert.equal((await store.fetch(req(0,settings))).status,200);
 assert.deepEqual((await read()).settings.objectState,settings.objectState);
 const old=structuredClone(DEFAULT_SHARED_SETTINGS);delete old.objectState;old.size=4;
 assert.equal((await store.fetch(req(1,old))).status,200);
 assert.deepEqual((await read()).settings.objectState,settings.objectState);
 assert.equal((await read()).settings.size,4);
 assert.equal((await store.fetch(req(1,DEFAULT_SHARED_SETTINGS))).status,409);
 const invalid=structuredClone(settings);invalid.objectState.items['building:R05'].locked='true';
 assert.equal((await store.fetch(req(2,invalid))).status,400);
 assert.equal((await read()).revision,2);
});
test('a legacy stored map receives locked defaults on GET without rewriting its revision',async()=>{
 const settings=structuredClone(DEFAULT_SHARED_SETTINGS);delete settings.objectState;
 const store=new CampusLayerStore({storage:{get:async()=>({settings,revision:7,updatedAt:null})}});
 const result=await(await store.fetch(new Request('https://internal/published'))).json();
 assert.equal(result.revision,7);assert.deepEqual(result.settings.objectState,{defaultLocked:true,items:{}});assert.equal(settings.objectState,undefined);
});
