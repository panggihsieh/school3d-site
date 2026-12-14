import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fingerprint,shouldFollow} from '../dist/tree/layer-cloud.js';
import {validatePublication} from '../dist/tree/layer-feed.js';
import {DEFAULT_SHARED_SETTINGS as seed} from '../dist/tree/layer-published-default.js';
import {TREE_IDS} from '../dist/tree/layer-inventory.js';
import {STATIONS} from '../dist/tree/station-data.js';
import {viewBounds,viewStations} from '../dist/tree/layer-view.js';
import {W,H,offset,treeRadius,treeCoverage,boundarySvg,createRenderer} from '../dist/tree/layer-renderer.js';
import {pathData,movePoint} from '../dist/tree/boundary-editor.js';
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
test('only curve and station positions affect framing, even with oversized crowns',()=>{
 const v=viewBounds(seed);
 const includes=(x,y,r=0)=>x-r>=v.x&&x+r<=v.x+v.width&&y-r>=v.y&&y+r<=v.y+v.height;
 for(const [x,y] of seed.boundarySegments.flat())assert.ok(includes(x,y));
 for(const t of trees)assert.ok(includes(t.px+offset,t.py+offset,treeRadius(t,seed)+48),t.id);
 assert.deepEqual(viewBounds({...seed,size:6,minimum:70}),v);
 assert.deepEqual(viewBounds({...seed,protectTrees:false}),v);
 assert.deepEqual(viewBounds({...seed,visibility:{showMask:false}}),{x:0,y:0,width:W,height:H});
});
test('downloaded and bundled SVG share a single editable curve for outline and cutout',()=>{
 const bundled=readFileSync(new URL('../dist/tree/layer-assets/editable-campus-boundary.svg',import.meta.url),'utf8');
 assert.equal(bundled.trim().replaceAll('\r\n','\n'),boundarySvg(seed.boundarySegments));
 const changed=structuredClone(seed.boundarySegments);
 movePoint(changed,0,0,460,485);
 for(const segments of [seed.boundarySegments,changed]){
  const svg=boundarySvg(segments);
  assert.ok(svg.includes('id="boundary-curve" d="'+pathData(segments)+'"'));
  assert.equal(svg.match(/href="#boundary-curve"/g).length,2);
  assert.doesNotMatch(svg,/<circle|tree-safety/);
 }
});
test('both canvases clip to the drawn path alone, including on redraw and with tree checks enabled',t=>{
 // Record paint operations, resetting the stored shapes whenever a mask is cleared.
 class Path {constructor(d){this.d=d;}}
 class Surface {
  shapes=[]; masks=[];
  getContext(){return this;}
  clearRect(){this.shapes=[];this.masks=[];}
  createRadialGradient(){return {addColorStop(){}};}
  fillRect(){} beginPath(){} arc(){} stroke(){}
  fill(path){this.shapes.push(path?.d??'extra shape');}
  drawImage(image){if(this.globalCompositeOperation==='destination-in')this.masks.push([...image.shapes]);}
 }
 t.after(()=>{delete globalThis.document;delete globalThis.Path2D;});
 globalThis.document={createElement:()=>new Surface()};
 globalThis.Path2D=Path;
 const {render,merged,layer}=createRenderer(trees),state=structuredClone(seed);
 for(const size of [3,6]){
  state.size=size;
  if(size===6)movePoint(state.boundarySegments,0,0,470,505);
  render({},state);
  const expected=[pathData(state.boundarySegments)];
  assert.deepEqual(merged.masks,[expected]);
  assert.deepEqual(layer.masks.at(-1),expected);
 }
 state.visibility.showMask=false;render({},state);
 assert.deepEqual(merged.masks,[]);
 assert.equal(layer.masks.length,1); // only the feathered tree layer
});
test('tree warnings distinguish missing margin, clipped crown and outside centre without changing the curve',t=>{
 t.after(()=>{delete globalThis.Path2D;});
 globalThis.Path2D=class {};
 // Straight boundary at x=300. Simulate point-in-fill and point-in-stroke.
 const ctx={save(){},restore(){},isPointInPath:(_,x)=>x>=300,
  isPointInStroke(_,x){return Math.abs(x-300)<=this.lineWidth/2;}};
 const samples=[290,320,350,400].map((x,id)=>({id:String(id),px:x-offset,py:500,radius:5}));
 const before=structuredClone(seed);
 assert.deepEqual(treeCoverage(ctx,samples,seed),{clipped:['0','1'],near:['2']});
 assert.equal(treeCoverage(ctx,samples,{...seed,protectTrees:false}),null);
 assert.equal(treeCoverage(ctx,samples,{...seed,visibility:{showMask:false}}),null);
 assert.deepEqual(seed,before);
});
test('labels at the gate stay separate on the editor, public and capture maps, without changing anchors',()=>{
 const before=structuredClone(seed.stationState),v=viewBounds(seed);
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
