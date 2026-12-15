import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync,existsSync} from 'node:fs';
import {campusMapImage} from '../dist/campus-map.js';import {stations,directions,latestViews} from '../dist/space-domain.js';
import {mapPoint,regionPoint,storedPoint,treePoint} from '../dist/aerial-coordinates.js';
import {mountLayerView,viewBounds} from '../dist/tree/layer-view.js';
import {DEFAULT_SHARED_SETTINGS as settings} from '../dist/tree/layer-published-default.js';
import {offset,W,H} from '../dist/tree/layer-renderer.js';
import {validateEcologyPosition} from '../dist/ecology-position-core.js';
const read=name=>readFileSync(new URL('../dist/'+name,import.meta.url),'utf8');
test('all active campus overview surfaces use the same current image and original entry-view labels',()=>{
 assert.ok(existsSync(new URL('../dist/'+campusMapImage,import.meta.url)));
 assert.ok(read('capture.html').includes(campusMapImage));assert.ok(read('space-capture.js').includes(campusMapImage));assert.ok(read('field.js').includes(campusMapImage));
 assert.match(read('photo-map.js'),/image.src=campusMapImage/);
 assert.deepEqual(directions.map(x=>x[0]),['north','east','south','west']);assert.deepEqual(directions.map(x=>x[1]),['前方','右方','後方','左方']);
 assert.ok(read('space-capture.js').includes('兩版俯視圖參考'));assert.ok(read('space-capture.js').includes('campus-overview-3d-north-v4.png'));
});
const crop=viewBounds(settings),full={x:0,y:0,width:W,height:H};
test('the teacher draft shares the homepage crop and follows mask changes without any station controls',async t=>{
 const nodes=[],classes=new Set();
 let check,revision=4;
 const map={prepend:node=>nodes.unshift(node),append:node=>nodes.push(node),classList:{
  toggle:(name,on)=>on?classes.add(name):classes.delete(name),remove:name=>classes.delete(name)
 }};
 const context={clearRect(){},drawImage(){},fillRect(){},fill(){},beginPath(){},arc(){},stroke(){},
  createRadialGradient:()=>({addColorStop(){}})};
 const stubs={
  window:{},location:{hostname:'example.test'},Image:class {async decode(){}},Path2D:class {},
  document:{visibilityState:'visible',addEventListener(){},createElement:tag=>({tag,dataset:{},setAttribute(){},getContext:()=>context})},
  IntersectionObserver:class {constructor(fn){this.observe=()=>fn([{isIntersecting:true}]);}}
 };
 for(const [key,value] of Object.entries(stubs)){
  const previous=Object.getOwnPropertyDescriptor(globalThis,key);
  t.after(()=>previous?Object.defineProperty(globalThis,key,previous):delete globalThis[key]);
  globalThis[key]=value;
 }
 t.mock.method(globalThis,'setInterval',fn=>{check=fn;});
 t.mock.method(globalThis,'fetch',async()=>({ok:true,json:async()=>({revision,settings:published})}));
 const published=structuredClone(settings);
 mountLayerView(map);
 const [canvas,badge]=nodes;
 assert.deepEqual(nodes.map(node=>node.tag),['canvas','span']);
 const ready=async rev=>{
  for(let i=0;i<100&&canvas.dataset.revision!==String(rev);i++)await new Promise(resolve=>setTimeout(resolve,5));
  assert.equal(canvas.dataset.revision,String(rev),badge.textContent);
  assert.ok(classes.has('using-layers'));
 };
 await ready(4);
 assert.deepEqual([canvas.width,canvas.height],[crop.width,crop.height]);
 published.visibility.showMask=false;revision++;check();
 await ready(5);
 assert.deepEqual([canvas.width,canvas.height],[W,H]);
});
const pixel=(p,view)=>[view.x+p.x*view.width/100,view.y+p.y*view.height/100];
const near=(a,b,tolerance=1e-8)=>assert.ok(Math.abs(a-b)<tolerance,`${a} vs ${b}`);
test('all carbon rows point to the same 127 aerial tree centres before and after a mask recrop',()=>{
 const raw=read('tree/layer-data.js');
 const {trees}=JSON.parse(raw.slice(raw.indexOf('{'),raw.lastIndexOf('}')+1));
 const byId=new Map(trees.map(t=>[t.id,t]));
 const plants=JSON.parse(read('data.json')).points.filter(p=>p.topic==='carbon');
 assert.equal(plants.length,127);
 assert.equal(new Set(plants.map(p=>p.id)).size,127);
 for(const plant of plants){
  const tree=byId.get(plant.id);
  assert.equal(tree.label,plant.label);
  for(const view of [crop,full]){
   const p=treePoint(tree,view);
   assert.ok(p.x>0&&p.x<100&&p.y>0&&p.y<100,tree.label);
   const [x,y]=pixel(p,view);
   near(x,tree.px+offset);near(y,tree.py+offset);
  }
 }
});
test('school labels follow the aerial roofs and courts, with the two ecology markers on their landmarks',()=>{
 const {regions}=JSON.parse(read('campus-regions.json'));
 const landmarks=new Map(regions.map(r=>[r.id,pixel(regionPoint(r,crop),crop)]));
 assert.equal(landmarks.size,22);
 for(const r of regions){
  const p=regionPoint(r,crop);
  assert.ok(p.x>0&&p.x<100&&p.y>0&&p.y<100,r.id);
  const [x,y]=landmarks.get(r.id),[u,v]=pixel(regionPoint(r,full),full);
  near(x,u);near(y,v);
 }
 // Bounds on the registered aerial, in the padded editor frame.
 for(const [id,x1,x2,y1,y2] of [
  ['R01',560,1040,700,865],['R02',630,840,465,565],['R05',1130,1250,750,820],
  ['R06',1100,1200,850,965],['R08',465,720,970,1075],['R09',725,1050,985,1080],
  ['R15',830,1070,1130,1340]
 ]){
  const [x,y]=landmarks.get(id);
  assert.ok(x>=x1&&x<=x2&&y>=y1&&y<=y2,id);
 }
 const {positions}=JSON.parse(read('ecology-positions.json'));
 for(const [id,region] of [['EC10','R13'],['EC11','R04']]){
  const [x,y]=pixel(mapPoint(positions[id],crop),crop),[u,v]=landmarks.get(region);
  near(x,u,5);near(y,v,5);
 }
 assert.equal(mapPoint(positions.EC01,crop),undefined);
 assert.equal(storedPoint(null,crop),null);
});
test('aerial clicks and ecology drafts round trip through the existing published percentage format',()=>{
 for(const view of [crop,full]){
  for(const x of [0,10,31.15,39.9,69.34,96.75,100])for(const y of [0,15.4,32.2,68.86,78.59,100]){
   const p={x,y},saved=storedPoint(p,view);
   const result=mapPoint(validateEcologyPosition(saved),view);
   near(result.x,p.x,.03);near(result.y,p.y,.03);
   assert.deepEqual(mapPoint(p,null),p);
   assert.deepEqual(storedPoint(p,null),p);
  }
 }
});
test('image station relocation preserves photo identity without inventing measured GPS',()=>{
 assert.deepEqual(stations.map(x=>x.id),[...Array.from({length:14},(_,i)=>'P'+String(i+1).padStart(2,'0')),'P16']);
 for(const s of stations){assert.ok(s.x>=0&&s.x<=100&&s.y>=0&&s.y<=100);assert.equal(s.confirmed,false);assert.equal(s.latitude,undefined);}
 assert.deepEqual(stations.find(s=>s.id==='P07').x,40);assert.deepEqual(stations.find(s=>s.id==='P09').y,24.5);
 const record={target:'P09',kind:'north',id:'existing'};assert.equal(latestViews([record],'P09').north,record);
});
