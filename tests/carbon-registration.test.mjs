import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {masterPlants} from '../dist/tree/tree-source.js';
import {carbonFit,carbonReferences} from '../dist/tree/carbon-registration.js';
import {campusBase} from '../dist/tree/atlas-map.js';
import {anchorPhoto,atlasFrame,originalAtlasPoint} from '../dist/tree/atlas-frame.js';
import {matchTrees} from '../dist/tree/aerial-grid.js';
const plants=masterPlants(JSON.parse(readFileSync(new URL('../dist/data.json',import.meta.url))));
globalThis.window={};
await import('../dist/tree/layer-data.js');
const trees=window.CAMPUS_TREE_LAYER_DATA.trees;
delete globalThis.window;
const refs=carbonReferences(plants,trees);
test('carbon registration and GPS residuals in each frame',()=>{
 const fit=carbonFit(refs,[]);
 assert.equal(refs.size,127);
 assert.equal(fit.sampleCount,125);
 for(const mode of [0,1,2]){
  const {width,height}=atlasFrame(mode);
  const locate=f=>matchTrees(campusBase(mode,[],f),mode,plants,[],new Map(),refs);
  const mean=rows=>rows.reduce((sum,r)=>{
   const [x,y]=originalAtlasPoint(r.gps,mode);
   return sum+Math.hypot(x-r.xy[0],y-r.xy[1]);
  },0)/rows.length;
  const rows=locate(fit);
  const count=rows.filter(r=>r.x>=0&&r.x<=width&&r.y>=0&&r.y<=height).length;
  console.log({mode,count,before:mean(locate(null)),after:mean(rows)});
  assert.equal(count,112);
  assert.ok(mean(rows)<0.25);
  const exceptions=rows.filter(r=>fit.error(refs.get(r.id))>0.1).map(r=>r.label).sort();
  assert.deepEqual(exceptions,['T001','T030','T058']);
  assert.ok(rows.every(r=>r.placement==='carbon'));
 }
});
test('offsets rotate, locks win over manual, missing IDs use grid and GPS is immutable',()=>{
 const snapshot=JSON.stringify(plants);
 const [{id},b,c]=plants;
 const moved=carbonReferences(plants,trees,{items:{['tree:'+id]:{dx:4,dy:7}}});
 const [x,y]=anchorPhoto(refs.get(id));
 const [u,v]=anchorPhoto(moved.get(id));
 assert.ok(Math.hypot(u-x-7,v-y+4)<1e-8);
 const anchors=[{...plants[0],x:90,y:80},{...b,x:200,y:60}];
 moved.delete(c.id);
 const locks=new Map([[id,{id,x:35,y:40}]]);
 const grid=campusBase(2,anchors,carbonFit(moved,anchors));
 const rows=matchTrees(grid,2,plants,anchors,locks,moved);
 assert.deepEqual(rows.slice(0,3).map(r=>r.placement),['locked','anchor','gps']);
 assert.deepEqual(rows[0].xy,anchorPhoto(locks.get(id)));
 assert.deepEqual(rows[1].xy,anchorPhoto(anchors[1]));
 assert.equal(JSON.stringify(plants),snapshot);
});
