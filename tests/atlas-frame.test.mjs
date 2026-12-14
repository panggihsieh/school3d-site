import test from 'node:test';
import assert from 'node:assert/strict';
import {atlasFrame,projectAtlasPoint} from '../dist/tree/atlas-frame.js';
test('horizontal frames include the original wall strip at image rows 1020–1179',()=>{
 for(const mode of [0,1]){
  const frame=atlasFrame(mode);
  for(const b of [0,1020,1100,1179]){
   const point=projectAtlasPoint(700,b,mode);
   assert.ok(point.x>=0&&point.x<=frame.width);
  }
  assert.equal(projectAtlasPoint(700,1179,mode).x,0);
 }
});
test('expanding the viewport preserves original image coordinates and relative tree spacing',()=>{
 for(const mode of [0,1,2]){
  const frame=atlasFrame(mode),point=projectAtlasPoint(760,1120,mode);
  const original=mode===2?{a:point.x,b:point.y}:{a:point.y/frame.scale+155,b:frame.width-point.x};
  assert.deepEqual(original,{a:760,b:1120});
 }
 assert.throws(()=>atlasFrame(3),RangeError);
});
