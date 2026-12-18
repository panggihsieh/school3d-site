import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {atlasFrame,campusFrame,projectAtlasPoint} from '../dist/tree/atlas-frame.js';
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

test('the registered aerial meets the original photo at the same pixels in all three frames',()=>{
 const html=readFileSync(new URL('../dist/tree/aerial-review.html',import.meta.url),'utf8');
 const matrix=html.match(/<image id="wide-photo"[^>]*transform="matrix\(([^)]+)\)"/)[1];
 const [a,b,c,d,e,f]=matrix.split(' ').map(Number);
 // Registered image pixels at the court, track, front gate and two ends of the join.
 for(const [u,v,x,y] of [[533,322,457,666],[839,587,722,360],[196,1171,1306,1003],[1199,20,155,0],[1199,1248,1383,0]]){
  for(const mode of [0,1,2]){
   const point=projectAtlasPoint(a*u+c*v+e,b*u+d*v+f,mode);
   assert.deepEqual(point,projectAtlasPoint(x,y,mode));
   assert.ok(campusFrame(mode).inside(point));
  }
 }
});

test('the outer edge leaves room for a selected tree while blank corners stay outside the photo',()=>{
 for(const mode of [0,1,2]){
  const {inside,viewBox:[left,top,w,h]}=campusFrame(mode);
  for(const [x,y] of [[155,-385],[1383,-385],[1460,1179],[155,1179]]){
   const p=projectAtlasPoint(x,y,mode);
   assert.ok(inside(p));
   assert.ok(Math.min(p.x-left,p.y-top,left+w-p.x,top+h-p.y)>=40);
  }
  for(const [x,y] of [[154,-1],[1384,-1],[720,-386],[1000,1180]]){
   assert.ok(!inside(projectAtlasPoint(x,y,mode)));
  }
 }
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
 const drawing=html.match(/<g id="drawing"[^>]*>\s*<image href="(assets\/campus-aerial-trace\.svg\?v=\d+)" width="1460" height="1179"\s*\/>\s*<\/g>\s*<\/g>/);
 assert.ok(drawing,'photo and SVG share their origin, size and scene matrix');
 assert.ok(html.includes('<a href="'+drawing[1]+'" download='));
 const svg=readFileSync(new URL(drawing[1].split('?')[0],base),'utf8');
 assert.match(svg,/<svg [^>]*width="1460" height="1179" viewBox="0 0 1460 1179"/);
 assert.doesNotMatch(svg,/<(?:image|script|foreignObject)\b|\bhref=|data:image/);
 assert.match(svg,/<g id="court" transform="translate\(457 666\) rotate\(4\)"/);
 assert.match(svg,/<circle cx="1117" cy="446" r="13"/);
});

test('outline mode reuses the vector paths for the measured photo landmarks',()=>{
 const svg=readFileSync(new URL('../dist/tree/assets/campus-aerial-trace.svg',import.meta.url),'utf8');
 const ids=Array.from(svg.matchAll(/\bid="([^"]+)"/g),m=>m[1]);
 assert.equal(new Set(ids).size,ids.length);
 for(const [,id] of svg.matchAll(/url\(#([^)]+)\)/g))assert.ok(ids.includes(id),'missing paint '+id);
 for(const name of ['edge','paint','anchor','vegetation','surface']){
  assert.ok(svg.includes('#outline:target .'+name));
 }
 const path=id=>svg.match(new RegExp('<path id="'+id+'" [^>]*?d="([^"]+)"'))[1];
 assert.match(path('running-track'),/722 360C.*804 444L800 756C.*721 841C/);
 assert.equal(path('classroom-eaves'),'M939 327L1036 332L1006 948L903 934Z');
 assert.match(path('covered-walk'),/M1015 749L1182 747L1179 831L1012 808Z/);
 assert.match(path('angled-panels'),/M1185 319L1253 355/);
 const markings=path('front-crossings');
 assert.equal(markings.match(/M/g).length,20);
 assert.match(markings,/M1374 965L1377 991.*M1327 1050L1330 1073/);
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

test('fast aerial preview and high resolution strip stay in registered coordinates',()=>{
 const base=new URL('../dist/tree/',import.meta.url);
 const html=readFileSync(new URL('aerial-review.html',base),'utf8');
 const preview=readFileSync(new URL('assets/atlas-preview-v1.webp',base));
 const strip=readFileSync(new URL('assets/atlas-extension-v1.webp',base));
 const original=readFileSync(new URL('layer-assets/campus-registered-aerial.webp',base));
 assert.ok(preview.length<50000);
 assert.ok(preview.length+strip.length<original.length/3);
 assert.match(html,/<image id="wide-photo" x="1199" y="20" width="385" height="1228"/);
 assert.match(html,/rel="preload" as="image" href="assets\/atlas-preview-v1.webp"/);
 assert.equal(strip.toString('ascii',12,16),'VP8 ');
 assert.equal(strip.readUInt16LE(26)&0x3fff,385);
 assert.equal(strip.readUInt16LE(28)&0x3fff,1228);
});
