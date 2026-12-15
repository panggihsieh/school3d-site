import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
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

test('the traced drawing and its reference photo share one original pixel frame',()=>{
 const base=new URL('../dist/tree/',import.meta.url);
 const html=readFileSync(new URL('aerial-review.html',base),'utf8');
 const ids=Array.from(html.matchAll(/\bid="([^"]+)"/g),m=>m[1]);
 assert.equal(new Set(ids).size,ids.length,'SVG groups must not reuse page control IDs');
 const photo=readFileSync(new URL('assets/campus-aerial-20261214.jpg',base));
 assert.equal(createHash('sha256').update(photo).digest('hex'),
  'a6366d10802b35d9eb2b99f25a31259d1de4940467c927ffcf98966d43f0b2dd',
  'Reference photo changed. Check the drawing and tree calibration against the new image.');
 assert.match(html,/<g id="scene">\s*<image href="assets\/campus-aerial-20261214\.jpg" width="1460" height="1179"\s*\/>\s*<g id="drawing"(?![^>]*transform=)/);
 assert.match(html,/<g id="court" transform="translate\(457 666\) rotate\(4\)"/);
 assert.match(html,/<circle cx="1117" cy="446" r="13"/);
});

test('landmarks stay registered with the photo, grid and tree points in all orientations',()=>{
 // Original pixels and independent measurements on the rotated 1179 x 1305 frame.
 const landmarks=[
  [457,666,513,302], [722,360,819,567], [721,841,338,566],
  [939,327,852,784], [1117,446,733,962], [1306,1003,176,1151], [1299,139,1040,1144]
 ];
 for(const mode of [0,1,2]){
  const {matrix:[a,b,c,d,e,f]}=atlasFrame(mode);
  for(const [x,y,horizontalX,horizontalY] of landmarks){
   const expectedX=mode===2?x:horizontalX;
   const expectedY=mode===2?y:mode===1?horizontalY:horizontalY*740/1305;
   const point=projectAtlasPoint(x,y,mode);
   assert.equal(point.x,expectedX);
   assert.ok(Math.abs(point.y-expectedY)<1e-9);
   assert.deepEqual({x:a*x+c*y+e,y:b*x+d*y+f},point);
  }
 }
});
