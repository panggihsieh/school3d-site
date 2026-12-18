import {validCoordinate} from './atlas-basemap.js';
import {campusFrame,anchorPhoto,originalAtlasPoint,projectAtlasPoint} from './atlas-frame.js?v=full-campus-1';
export {gridTransform} from './atlas-basemap.js';

// Layer 3 only consumes the current layer 6 projection. Project each parallel
// and meridian instead of interpolating latitude in screen pixels.
export function gridLines(base,step,bounds=base){
 if(!base||!Number.isFinite(step)||step<=0)return null;
 const {width:w,height:h,top=0}=bounds;
 const corners=bounds===base?base.corners:
  [[0,top],[w,top],[w,top+h],[0,top+h]].map(([x,y])=>base.at(x,y));
 if(!corners.every(validCoordinate))return null;
 const lines=[];
 for(const axis of [0,1]){
  const values=corners.map(p=>p[axis]);
  const first=Math.ceil(Math.min(...values)/step),last=Math.floor(Math.max(...values)/step);
  if(!Number.isSafeInteger(first)||!Number.isSafeInteger(last)||last-first>300)return null;
  const other=corners.map(p=>p[1-axis]);
  for(let i=first;i<=last;i++){
   const value=i*step;
   const ends=[Math.min(...other),Math.max(...other)].map(v=>axis?base.pixel(v,value):base.pixel(value,v));
   if(!ends.every(p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y)))return null;
   const [{x,y},end]=ends,dx=end.x-x,dy=end.y-y;
   let lo=0,hi=1;
   for(const [start,delta,max] of [[x,dx,w],[y-top,dy,h]]){
    if(Math.abs(delta)<1e-9){
     if(start<0||start>max)hi=-1;
     continue;
    }
    const t0=-start/delta,t1=(max-start)/delta;
    lo=Math.max(lo,Math.min(t0,t1));
    hi=Math.min(hi,Math.max(t0,t1));
   }
   if(lo>=hi)continue;
   lines.push({axis,value,major:i%5===0,x1:x+lo*dx,y1:y+lo*dy,x2:x+hi*dx,y2:y+hi*dy});
  }
 }
 return lines;
}

// Layer 5 uses the continuous coordinates of layer 3, even when its lines
// are hidden. Keep the unmodified GPS match alongside any image override.
export function matchTrees(grid,mode,trees,controls,locks,refs=new Map()){
 const anchors=new Map(controls.map(p=>[p.id,p]));
 const rows=[];
 for(const tree of trees){
  const {id,longitude,latitude}=tree;
  const gps=grid&&validCoordinate([longitude,latitude])?grid.pixel(longitude,latitude):null;
  const match=Number.isFinite(gps?.x)&&Number.isFinite(gps?.y)?gps:null;
  const fixed=locks.get(id)??anchors.get(id)??refs.get(id);
  if(!match&&!fixed)continue;
  const xy=fixed?anchorPhoto(fixed):originalAtlasPoint(match,mode);
  const {x,y}=fixed?projectAtlasPoint(...xy,mode):match;
  rows.push({...tree,gps:match,xy,x,y,anchor:fixed,placement:locks.has(id)?'locked':anchors.has(id)?'anchor':fixed?'carbon':'gps'});
 }
 return rows;
}

export function setupGrid(map,svg,onProjection){
 const get=id=>document.getElementById(id);
 const layer=get('gps-grid'),toggle=get('gps-toggle'),spacing=get('gps-step'),readout=get('gps-position');
 let current;
 function inspect(event){
  if(!current||!toggle.checked)return;
  const p=new DOMPoint(event.clientX,event.clientY).matrixTransform(map.getScreenCTM().inverse());
  const pair=current.at(p.x,p.y);
  if(validCoordinate(pair))readout.textContent='游標　北緯 '+pair[1].toFixed(6)+'°　東經 '+pair[0].toFixed(6)+'°';
 }
 map.addEventListener('pointermove',inspect);
 map.addEventListener('pointerdown',inspect);
 function drawGrid(base,controls,fit){
  layer.replaceChildren();
  current=base;
  onProjection(base);
  get('gps-info').hidden=!toggle.checked;
  if(!toggle.checked)return;
  readout.textContent='移動游標或輕點地圖查看座標';
  const status=get('gps-fit');
  status.textContent=!fit?'尚未校準，請設定至少兩棵相距較遠的基準樹。':
   fit.sampleCount?'植物碳資訊與手動基準共 '+fit.sampleCount+' 組 GPS 校準，須另以現場樹位核對。':
   controls.length===2?'已用兩棵樹對位，請用其他已知樹核對。':
   '基準樹對位偏差（公尺） '+controls.map(t=>t.label+' '+fit.error(t).toFixed(1)).join('、')+'。請另用未固定的樹核對。';
  const frame=campusFrame(get('frame').selectedIndex);
  const lines=gridLines(base,Number(spacing.value),frame);
  if(!lines){readout.textContent='對位範圍異常，請檢查基準樹間距或加大格距。';return;}
  const labels=[];
  for(const {axis,value,major,x1,y1,x2,y2} of lines){
   const attrs={x1,y1,x2,y2,'vector-effect':'non-scaling-stroke'};
   svg('line',{...attrs,stroke:'#102632','stroke-width':major?3:2,opacity:.48},layer);
   svg('line',{...attrs,stroke:axis?'#ffdf78':'#86faff','stroke-width':major?1.8:.9,opacity:major?1:.68},layer);
   if(!major)continue;
   for(const t of [.15,.85,.32,.68,.5]){
    const x=x1+t*(x2-x1),y=y1+t*(y2-y1);
    const fits=[-64,64].every(dx=>[-15,15].every(dy=>frame.inside({x:x+dx,y:y+dy})));
    if(!fits||labels.some(l=>Math.abs(l.x-x)<128&&Math.abs(l.y-y)<30))continue;
    labels.push({x,y,text:value.toFixed(5)+'°'+(axis?'N':'E'),axis});break;
   }
  }
  for(const {x,y,text,axis} of labels)svg('text',{x,y:y+6,style:'font:bold 17px system-ui;stroke:#112733;stroke-width:5;fill:'+(axis?'#ffdf78':'#86faff')},layer,text);
 }
 drawGrid.updateProjection=base=>{if(current)current=base;};
 return drawGrid;
}
