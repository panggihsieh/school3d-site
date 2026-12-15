import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {loadImages} from '../dist/tree/layer-renderer.js';
test('map WebP display assets preserve originals and reduce the initial image payload',()=>{
 let original=0,display=0;
 for(const name of ['campus-wildgrass','campus-registered-aerial']){
  const file=new URL('../dist/tree/layer-assets/'+name+'.webp',import.meta.url),bytes=readFileSync(file);
  assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.toString('ascii',8,12),'WEBP');
  display+=bytes.length;original+=statSync(new URL('../dist/tree/layer-assets/'+name+'.png',import.meta.url)).size;
 }
 assert.ok(display<original*.2);assert.ok(display<1200000);
});
test('concurrent maps share decoded images and failed WebP loads fall back to original PNG',async t=>{
 const prior=globalThis.Image,requests=[];
 t.after(()=>{if(prior===undefined)delete globalThis.Image;else globalThis.Image=prior;});
 globalThis.Image=class{set src(url){this.url=url;requests.push(url);}decode(){return this.url.endsWith('.webp')?Promise.reject(Error('unsupported WebP')):Promise.resolve();}};
 const data={base:'./test-cache-base.png',aerial:'./test-cache-aerial.png',webp:{base:'./test-cache-base.webp',aerial:'./test-cache-aerial.webp'}};
 const [a,b]=await Promise.all([loadImages(data),loadImages(data)]);
 assert.equal(requests.length,4);assert.strictEqual(a.base,b.base);assert.strictEqual(a.aerial,b.aerial);
 assert.ok(a.base.url.endsWith('.png'));assert.ok(a.aerial.url.endsWith('.png'));
});
