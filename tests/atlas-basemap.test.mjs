import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdtempSync,mkdirSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
import {fitTrees} from '../dist/tree/calibration.js';
import {projectAtlasPoint} from '../dist/tree/atlas-frame.js';
import {localBase,googleBase,googleMapsURL,validCoordinate} from '../dist/tree/atlas-basemap.js';
import {gridLines,matchTrees} from '../dist/tree/aerial-grid.js';
import {createGoogleLayer,loadGoogleMaps} from '../dist/tree/atlas-google.js';

const close=(x,y,eps=1e-8)=>assert.ok(Math.abs(x-y)<eps,x+' != '+y);
const calibration=fitTrees([
 {longitude:120.554,latitude:23.558,x:100,y:150},
 {longitude:120.555,latitude:23.559,x:440,y:210},
 {longitude:120.554,latitude:23.559,x:240,y:90}
]);
function photo(t){
 assert.equal(t.id,undefined,'individual tree locks must not affect the grid');
 const [x,y]=calibration.project(t);
 return [x*1460/600,(y-12)*1179/485];
}
class Point{constructor(x,y){this.x=x;this.y=y;}}
function mockProjection(zoom,dx,dy){
 // Google world coordinates, followed by zoom and translation into div pixels.
 const size=256*2**zoom;
 return {
  fromLatLngToDivPixel({lat,lng}){
   const y=Math.log(Math.tan((90+lat)*Math.PI/360))/Math.PI;
   return new Point(dx+size*(lng+180)/360,dy+size*(1-y)/2);
  },
  fromDivPixelToLatLng(p){
   assert.ok(p instanceof Point);
   return {lng:()=>360*(p.x-dx)/size-180,
    lat:()=>Math.atan(Math.sinh(Math.PI*(1-2*(p.y-dy)/size)))*180/Math.PI};
  }
 };
}
function verifyGrid(base){
 for(const step of [.0002,.0001,.00005,.00002]){
  const lines=gridLines(base,step);
  assert.deepEqual(new Set(lines.map(l=>l.axis)),new Set([0,1]));
  for(const l of lines){
   for(const [x,y] of [[l.x1,l.y1],[l.x2,l.y2]]){
    assert.ok(x>=-1e-6&&x<=base.width+1e-6&&y>=-1e-6&&y<=base.height+1e-6);
    assert.ok(Math.min(Math.abs(x),Math.abs(y),Math.abs(base.width-x),Math.abs(base.height-y))<1e-6);
    close(base.at(x,y)[l.axis],l.value,1e-9);
   }
  }
 }
}
for(const mode of [0,1,2]){
 test('layer 6 drives layer 3 in photo frame '+mode+' with and without map tiles',()=>{
  const local=localBase(photo,mode);
  assert.equal(local.source,'local');
  const tree={longitude:120.55432,latitude:23.55864};
  const p=projectAtlasPoint(...photo(tree),mode);
  const [lng,lat]=local.at(p.x,p.y);
  close(lng,tree.longitude);
  close(lat,tree.latitude);
  verifyGrid(local);
  for(const projection of [mockProjection(17,-2188,410),mockProjection(21,1478,520)]){
   const live=googleBase(local,projection,Point);
   assert.equal(live.source,'google');
   const [matched]=matchTrees(live,mode,[tree],[],new Map());
   const localPoint=local.pixel(tree.longitude,tree.latitude);
   close(matched.x,localPoint.x,1e-5);close(matched.y,localPoint.y,1e-5);
   const [lng,lat]=live.at(matched.x,matched.y);
   close(lng,tree.longitude);close(lat,tree.latitude);
   const [a,b,c,d,e,f]=live.matrix,[u,v,w,z]=live.upright;
   close(a*w+c*z,0);close(b*u+d*v,0);close(a*u+c*v,b*w+d*z);
   assert.ok(a*u+c*v>0);
   for(const [x,y] of [[0,0],[local.width,local.height],[0,local.height],[p.x,p.y]]){
    const [lng,lat]=local.at(x,y);
    const q=projection.fromLatLngToDivPixel({lng,lat});
    close(a*x+c*y+e,q.x,1e-5);close(b*x+d*y+f,q.y,1e-5);
    const ll=live.at(x,y);
    close(ll[0],lng);close(ll[1],lat);
    const pt=live.pixel(...ll);
    close(pt.x,x,1e-5);close(pt.y,y,1e-5);
   }
   verifyGrid(live);
  }
 });
}

test('invalid fixes and degenerate projections do not produce misleading links or grids',()=>{
 const local=localBase(photo,0);
 assert.equal(localBase(()=>[0,0],0),null);
 for(const step of [0,-1,1e-12,Infinity,NaN])assert.equal(gridLines(local,step),null);
 assert.equal(gridLines(null,.0001),null);
 for(const result of [null,new Point(0,0)])assert.throws(()=>googleBase(local,{fromLatLngToDivPixel:()=>result},Point));
 const projection=mockProjection(18,0,0);
 projection.fromDivPixelToLatLng=()=>null;
 assert.throws(()=>googleBase(local,projection,Point));
 for(const pair of [null,'ab',[23,120],[0,NaN],[Infinity,0],[220,35]]){
  assert.equal(validCoordinate(pair),false);
  assert.equal(googleMapsURL(pair),null);
 }
 const link=new URL(googleMapsURL([120.554739,23.558825]));
 assert.equal(link.origin+link.pathname,'https://www.google.com/maps/search/');
 assert.equal(link.searchParams.get('query'),'23.558825,120.554739');
 assert.equal(link.searchParams.get('api'),'1');
 assert.equal(link.searchParams.has('key'),false);
});

test('no browser key means no remote script and no Google map load',async()=>{
 await assert.rejects(loadGoogleMaps(' '),/未啟用/);
 const html=readFileSync(new URL('../dist/tree/aerial-review.html',import.meta.url),'utf8');
 assert.match(html,/<meta name="google-maps-browser-key" content="">/);
 assert.doesNotMatch(html,/maps\.googleapis\.com/);
 assert.match(html,/<option value="satellite" disabled>/);
 assert.match(html,/<option value="roadmap" disabled>/);
 assert.ok(html.indexOf('id="google-basemap"')<html.indexOf('id="aerial-map"'));
});

test('a map type authorization failure cannot move the restored SVG into the hidden host',()=>{
 const parent={appendChild(node){node.parentNode=this;}};
 const host={...parent,ownerDocument:{createElement:()=>({...parent,style:{},remove(){}})}};
 const svg={parentNode:parent,style:{setProperty(){}},removeAttribute(attr){assert.equal(attr,'style');this.style={setProperty(){}};}};
 let draws=0,instances=0;
 class Map{
  constructor(){instances++;this.type='satellite';}
  getMapTypeId(){return this.type;}
  setMapTypeId(type){this.type=type;if(type==='roadmap')layer.hide();}
  fitBounds(){}
 }
 class OverlayView{
  static preventMapHitsAndGesturesFrom(target){assert.notEqual(target,svg);}
  setMap(map){if(map){this.onAdd();this.draw();}else this.onRemove();}
  getPanes(){return {overlayMouseTarget:host};}
  getProjection(){return mockProjection(18,0,0);}
 }
 const maps={Map,Point,OverlayView,LatLngBounds:class{extend(){}}};
 const layer=createGoogleLayer(maps,host,svg,()=>draws++,()=>assert.fail('projection failed'));
 const base=localBase(photo,0);
 layer.update(base,'satellite',true);
 assert.equal(svg.parentNode.parentNode,host);
 layer.update(base,'roadmap',true);
 assert.equal(svg.parentNode,parent);
 assert.equal(svg.style.transform,undefined);
 assert.equal(draws,1);
 layer.update(base,'satellite',true);
 assert.equal(instances,1);
 assert.equal(draws,2);
 layer.hide();
 assert.equal(svg.parentNode,parent);
});

test('Pages configures only the deploy artifact using a restricted browser-key placeholder',t=>{
 const dir=mkdtempSync(join(tmpdir(),'atlas-layer-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const script=fileURLToPath(new URL('../scripts/configure-atlas-map.mjs',import.meta.url));
 const target=join(dir,'dist','tree','aerial-review.html');
 mkdirSync(join(dir,'dist','tree'),{recursive:true});
 const original='<meta name="google-maps-browser-key" content="">';
 writeFileSync(target,original);
 const run=key=>execFileSync(process.execPath,[script],{cwd:dir,stdio:'pipe',env:{...process.env,GOOGLE_MAPS_BROWSER_KEY:key}});
 run('');
 assert.equal(readFileSync(target,'utf8'),original);
 assert.throws(()=>run('untrusted-attribute-content-"<>'));
 assert.equal(readFileSync(target,'utf8'),original);
 const fixture='local-only-opaque-fixture';
 run(fixture);
 assert.equal(readFileSync(target,'utf8'),original.replace('""','"'+fixture+'"'));
});
