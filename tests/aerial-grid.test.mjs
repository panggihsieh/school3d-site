import test from 'node:test';
import assert from 'node:assert/strict';
import {gridTransform} from '../dist/tree/aerial-grid.js';
import {projectAtlasPoint} from '../dist/tree/atlas-frame.js';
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
