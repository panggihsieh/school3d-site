import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fingerprint,shouldFollow} from '../dist/tree/layer-cloud.js';
import {validatePublication} from '../dist/tree/layer-feed.js';
import {DEFAULT_SHARED_SETTINGS as seed} from '../dist/tree/layer-published-default.js';
import {TREE_IDS} from '../dist/tree/layer-inventory.js';
import {STATIONS} from '../dist/tree/station-data.js';
import {viewBounds,viewStations} from '../dist/tree/layer-view.js';
import {W,H,offset,treeRadius} from '../dist/tree/layer-renderer.js';
import {stationBoxes} from '../dist/tree/station-editor.js';
import {stations} from '../dist/space-domain.js';

const raw=readFileSync(new URL('../dist/tree/layer-data.js',import.meta.url),'utf8');
const {trees}=JSON.parse(raw.slice(raw.indexOf('{'),raw.lastIndexOf('}')+1));
const current=fingerprint(seed);
test('published view and camera links use all official IDs and the locked 23-node mask',()=>{
 assert.deepEqual(seed.stationState.style,{fontSize:36,strokeWidth:2,boxScale:1});
 assert.equal(seed.boundarySegments.length,23);
 assert.equal(seed.locked,true);
 assert.deepEqual(seed.stationState.points.map(p=>p.id),stations.map(s=>s.id));
 assert.deepEqual(STATIONS.map(({id,x,y})=>({id,x,y})),seed.stationState.points);
 assert.deepEqual(trees.map(t=>t.id),TREE_IDS);
 assert.equal(trees.length,127);
 assert.deepEqual(validatePublication({revision:1,settings:seed}).settings,seed);
 assert.throws(()=>validatePublication({revision:1,settings:{...seed,stationState:null}}));
 assert.throws(()=>validatePublication({revision:-1,settings:seed}));
});
test('public canvas includes all curve handles and all 127 crown safety circles',()=>{
 const v=viewBounds(seed,trees);
 const includes=(x,y,r=0)=>x-r>=v.x&&x+r<=v.x+v.width&&y-r>=v.y&&y+r<=v.y+v.height;
 for(const [x,y] of seed.boundarySegments.flat())assert.ok(includes(x,y));
 for(const t of trees)assert.ok(includes(t.px+offset,t.py+offset,treeRadius(t,seed)+48),t.id);
 assert.deepEqual(viewBounds({...seed,visibility:{showMask:false}},trees),{x:0,y:0,width:W,height:H});
});
test('labels at the gate stay separate on the editor, public and capture maps, without changing anchors',()=>{
 const before=structuredClone(seed.stationState),v=viewBounds(seed,trees);
 const layouts=[stationBoxes(seed.stationState,W,H),
  ...[320,720,1080].flatMap(w=>[false,true].map(count=>viewStations(seed.stationState,v,w,count)))];
 for(const boxes of layouts){
  assert.equal(boxes.size,15);
  for(const [id,a] of boxes)for(const [other,b] of boxes){
   if(id===other)continue;
   assert.ok(Math.abs(a.x-b.x)>=(a.width+b.width)/2||Math.abs(a.y-b.y)>=(a.height+b.height)/2,id+' overlaps '+other);
  }
 }
 assert.deepEqual(seed.stationState,before);
});
test('devices follow remote revisions unless an actual local edit or a saved draft differs',()=>{
 const s={remote:'next',current,initial:current,lastApplied:null};
 assert.ok(shouldFollow(s));
 assert.ok(shouldFollow({...s,restored:{synced:true}}));
 assert.ok(shouldFollow({...s,lastApplied:current}));
 assert.ok(!shouldFollow({...s,lastApplied:current,current:'my edits'}));
 assert.ok(!shouldFollow({...s,restored:{synced:false}}));
 assert.ok(!shouldFollow({...s,current:'changed while loading'}));
 assert.ok(shouldFollow({...s,current:'next',restored:{synced:false}}));
 const legacy=structuredClone(seed);
 legacy.stationState.style.fontSize=16;
 const legacyKey=fingerprint(legacy);
 assert.ok(shouldFollow({...s,initial:legacyKey,current:legacyKey,restored:legacy}));
 assert.ok(!shouldFollow({...s,initial:legacyKey,current:legacyKey,restored:{...legacy,synced:false}}));
 legacy.boundarySegments[0][1][0]+=1;
 const edited=fingerprint(legacy);
 assert.ok(!shouldFollow({...s,initial:edited,current:edited,restored:legacy}));
});
test('partial local station overrides match their validated server representation',()=>{
 const changed=structuredClone(seed);
 changed.stationState.points[2].style={fontSize:41};
 assert.equal(fingerprint(changed),fingerprint(validatePublication({revision:2,settings:changed}).settings));
 assert.notEqual(fingerprint(changed),current);
});
