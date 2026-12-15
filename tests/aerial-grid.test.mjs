import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gridTransform,gridLines,matchTrees} from '../dist/tree/aerial-grid.js';
import {anchorPhoto,photoAnchor,projectAtlasPoint} from '../dist/tree/atlas-frame.js';
import {campusBase} from '../dist/tree/atlas-map.js';
import {masterPlants} from '../dist/tree/tree-source.js';
import {fitTrees} from '../dist/tree/calibration.js';

test('grid coordinates follow calibrated trees in every frame',()=>{
 const fit=fitTrees([
  {longitude:120.554,latitude:23.558,x:100,y:150},
  {longitude:120.555,latitude:23.559,x:440,y:210},
  {longitude:120.554,latitude:23.559,x:240,y:90}
 ]);
 const photo=p=>{
  const [x,y]=fit.project(p);
  return [x*1460/600,(y-12)*1179/485];
 };
 const tree={longitude:120.55432,latitude:23.55864};
 for(const mode of [0,1,2]){
  const {x,y}=projectAtlasPoint(...photo(tree),mode);
  const [lon,lat]=gridTransform(photo,mode)(x,y);
  assert.ok(Math.abs(lon-tree.longitude)<1e-9);
  assert.ok(Math.abs(lat-tree.latitude)<1e-9);
 }
 assert.equal(gridTransform(()=>[1,1],0),null);
});

const inventory=masterPlants(JSON.parse(readFileSync(new URL('../dist/data.json',import.meta.url),'utf8')));
const tree=label=>inventory.find(t=>t.label===label);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);
// Synthetic control points exercise changes of projection. They are not a field survey.
const controls=[
 {...tree('T001'),x:505,y:423},
 {...tree('T030'),x:366,y:273},
 {...tree('T058'),x:232,y:263}
];

test('all inventory fixes round-trip through layer 3 in every frame, including shared GPS',()=>{
 assert.equal(inventory.length,127);
 for(const mode of [0,1,2]){
  for(const anchors of [[],controls.slice(0,1),controls.slice(0,2),controls]){
   const grid=campusBase(mode,anchors,fitTrees(anchors));
   const rows=matchTrees(grid,mode,inventory,anchors,new Map());
   assert.equal(rows.length,inventory.length);
   for(const t of rows){
    const [lng,lat]=grid.at(t.gps.x,t.gps.y);
    near(lng,t.longitude);near(lat,t.latitude);
    const frame=projectAtlasPoint(...t.xy,mode);
    near(frame.x,t.x);near(frame.y,t.y);
    if(t.placement==='gps'){
     near(t.x,t.gps.x);near(t.y,t.gps.y);
    }else{
     const p=photoAnchor(t.xy);
     near(p.x,t.anchor.x);near(p.y,t.anchor.y);
    }
   }
   for(const [a,b] of [['T108','T109'],['T120','T121']]){
    assert.deepEqual(rows.find(t=>t.label===a).gps,rows.find(t=>t.label===b).gps);
   }
  }
 }
});

test('a GPS match lies on its meridian and parallel and is independent of visible grid spacing',()=>{
 const grid=campusBase(1,[],null);
 const t={id:'sample',longitude:120.5544,latitude:23.5582};
 const [p]=matchTrees(grid,1,[t],[],new Map());
 for(const step of [.0002,.0001,.00005,.00002]){
  const lines=gridLines(grid,step);
  for(const axis of [0,1]){
   const value=axis?t.latitude:t.longitude;
   const l=lines.find(line=>line.axis===axis&&Math.abs(value-line.value)<1e-10);
   const dx=l.x2-l.x1,dy=l.y2-l.y1;
   near(((p.x-l.x1)*dy-(p.y-l.y1)*dx)/Math.hypot(dx,dy),0);
  }
 }
});

test('calibration moves GPS matches while locked and manually placed image points stay put',()=>{
 const pin={id:tree('T001').id,x:521,y:415};
 const before=structuredClone(controls);
 const locks=new Map([[pin.id,pin]]);
 const shifted=controls.map(t=>t.label==='T058'?{...t,x:t.x-25}:t);
 const locate=(anchors,locked)=>matchTrees(campusBase(0,anchors,fitTrees(anchors)),0,
  [tree('T001'),tree('T030'),tree('T002')],anchors,locked);
 const a=locate(controls,locks),b=locate(shifted,locks);
 assert.deepEqual(a.map(t=>t.placement),['locked','anchor','gps']);
 assert.deepEqual(a[0].xy,anchorPhoto(pin));
 assert.deepEqual(a[1].xy,anchorPhoto(controls[1]));
 for(const i of [0,1]){
  assert.deepEqual(a[i].xy,b[i].xy);
  assert.notDeepEqual(a[i].gps,b[i].gps);
 }
 assert.notDeepEqual(a[2].xy,b[2].xy);
 const unlocked=locate(controls,new Map());
 assert.deepEqual(unlocked[0].xy,anchorPhoto(controls[0]));
 assert.deepEqual(a.map(t=>t.gps),unlocked.map(t=>t.gps));
 assert.deepEqual(controls,before);
});

test('layer 5 uses the grid result verbatim, without snapping, clamping or faking missing positions',()=>{
 const t=tree('T002'),point={x:-34.24,y:1280.94};
 const projection={pixel:(lng,lat)=>{
  assert.deepEqual([lng,lat],[t.longitude,t.latitude]);
  return point;
 }};
 const [row]=matchTrees(projection,2,[t],[],new Map());
 assert.deepEqual(row.xy,[point.x,point.y]);
 assert.deepEqual(matchTrees(null,0,[t],[],new Map()),[]);
 assert.deepEqual(matchTrees({pixel:()=>({x:NaN,y:0})},0,[t],[],new Map()),[]);
 assert.deepEqual(matchTrees(projection,0,[{...t,latitude:null}],[],new Map()),[]);
 const [fixed]=matchTrees(null,2,[t],[],new Map([[t.id,{x:300,y:12}]]));
 assert.deepEqual(fixed.xy,[730,0]);
 assert.equal(fixed.gps,null);
});
