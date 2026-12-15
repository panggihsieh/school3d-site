import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const read=file=>readFileSync(new URL('../dist/'+file,import.meta.url),'utf8');
test('published maps and photo tours no longer load a WebGL engine or model animation loop',()=>{
 for(const name of ['app.js','tour.js','tree-photo-card.js','index.html','tour.html']){
  assert.doesNotMatch(read(name),/THREE\.|WebGLRenderer|GLTFLoader|OrbitControls|type="importmap"|requestAnimationFrame|campus\.glb/,name);
 }
 for(const file of ['tree-visuals.js','vendor/three.module.js','vendor/three.core.js','vendor/OrbitControls.js','vendor/GLTFLoader.js','assets/campus.glb'])assert.equal(existsSync(new URL('../dist/'+file,import.meta.url)),false,file);
 assert.doesNotMatch(read('index.html'),/id="(?:scene|viewport|markers|zoom-in|zoom-out|reset-view|top-view)"/);
});
test('photo-only pages retain compatible station and photograph flows',()=>{
 assert.match(read('app.js'),/showTreeCard/);assert.match(read('tree-photo-card.js'),/onPhoto\(p.id,data\)/);
 assert.match(read('tour.js'),/mountSimpleTour/);assert.match(read('tour.js'),/Promise.allSettled/);
 assert.match(read('tour.html'),/id="simple-view"/);assert.match(read('tour.html'),/id="capture-space"/);
 assert.match(read('simple-tour.js'),/nextDirection/);assert.match(read('simple-tour.js'),/stationChangeNotice/);
 assert.match(read('map-orientation.css'),/width:min\(100%,1200px\)/);
});
